use chrono::Utc;
use sqlx::{QueryBuilder, Sqlite, SqlitePool};
use uuid::Uuid;

use crate::{
    errors::AppError,
    models::{
        CategorySummary, CreateProductRequest, DashboardStats, NewsletterResponse,
        PaginatedProductsResponse, Product, ProductQuery, UpdateProductRequest,
    },
};

pub async fn list_products(
    pool: &SqlitePool,
    query: ProductQuery,
) -> Result<PaginatedProductsResponse, AppError> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query.limit.unwrap_or(12).clamp(1, 100);
    let offset = (page - 1) * limit;

    let mut count_qb: QueryBuilder<Sqlite> =
        QueryBuilder::new("SELECT COUNT(*) FROM products WHERE 1=1");
    let mut data_qb: QueryBuilder<Sqlite> = QueryBuilder::new("SELECT * FROM products WHERE 1=1");

    if let Some(ref search) = query.search {
        let trimmed = search.trim();
        if !trimmed.is_empty() {
            let pattern = format!("%{}%", trimmed);
            count_qb
                .push(" AND (name LIKE ")
                .push_bind(pattern.clone())
                .push(" OR description LIKE ")
                .push_bind(pattern.clone())
                .push(" OR category LIKE ")
                .push_bind(pattern.clone())
                .push(")");
            data_qb
                .push(" AND (name LIKE ")
                .push_bind(pattern.clone())
                .push(" OR description LIKE ")
                .push_bind(pattern.clone())
                .push(" OR category LIKE ")
                .push_bind(pattern)
                .push(")");
        }
    }

    if let Some(ref category) = query.category {
        let trimmed = category.trim();
        if !trimmed.is_empty() && !trimmed.eq_ignore_ascii_case("all") {
            count_qb.push(" AND category = ").push_bind(trimmed.to_string());
            data_qb.push(" AND category = ").push_bind(trimmed.to_string());
        }
    }

    if let Some(true) = query.featured {
        count_qb.push(" AND is_featured = 1");
        data_qb.push(" AND is_featured = 1");
    }

    if let Some(true) = query.best_seller {
        count_qb.push(" AND is_best_seller = 1");
        data_qb.push(" AND is_best_seller = 1");
    }

    if let Some(true) = query.on_sale {
        count_qb.push(" AND discount_price IS NOT NULL AND discount_price < price");
        data_qb.push(" AND discount_price IS NOT NULL AND discount_price < price");
    }

    let order_clause = match query.sort.as_deref() {
        Some("price_asc") => " ORDER BY COALESCE(discount_price, price) ASC",
        Some("price_desc") => " ORDER BY COALESCE(discount_price, price) DESC",
        Some("name_asc") => " ORDER BY name ASC",
        Some("oldest") => " ORDER BY created_at ASC",
        _ => " ORDER BY created_at DESC",
    };
    data_qb.push(order_clause);
    data_qb.push(" LIMIT ").push_bind(limit).push(" OFFSET ").push_bind(offset);

    let total: (i64,) = count_qb.build_query_as().fetch_one(pool).await?;
    let items: Vec<Product> = data_qb.build_query_as().fetch_all(pool).await?;

    let total_pages = ((total.0 as f64) / (limit as f64)).ceil() as i64;

    Ok(PaginatedProductsResponse {
        items,
        total: total.0,
        page,
        limit,
        total_pages: total_pages.max(1),
    })
}

pub async fn get_product_by_id(pool: &SqlitePool, id: &str) -> Result<Product, AppError> {
    let product = sqlx::query_as::<_, Product>("SELECT * FROM products WHERE id = ?")
        .bind(id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("Product '{}' not found", id)))?;

    Ok(product)
}

pub async fn create_product(
    pool: &SqlitePool,
    req: CreateProductRequest,
) -> Result<Product, AppError> {
    if let Some(discount) = req.discount_price {
        if discount >= req.price {
            return Err(AppError::BadRequest(
                "Discount price must be less than the regular price".to_string(),
            ));
        }
    }

    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let is_featured = req.is_featured.unwrap_or(false);
    let is_best_seller = req.is_best_seller.unwrap_or(false);

    sqlx::query(
        r#"
        INSERT INTO products (
            id, name, description, price, discount_price, category,
            image_url, stock_quantity, is_featured, is_best_seller,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        "#,
    )
    .bind(&id)
    .bind(req.name.trim())
    .bind(req.description.trim())
    .bind(req.price)
    .bind(req.discount_price)
    .bind(req.category.trim())
    .bind(req.image_url.trim())
    .bind(req.stock_quantity)
    .bind(is_featured)
    .bind(is_best_seller)
    .bind(&now)
    .bind(&now)
    .execute(pool)
    .await?;

    get_product_by_id(pool, &id).await
}

pub async fn update_product(
    pool: &SqlitePool,
    id: &str,
    req: UpdateProductRequest,
) -> Result<Product, AppError> {
    let existing = get_product_by_id(pool, id).await?;

    if let Some(discount) = req.discount_price {
        if discount >= req.price {
            return Err(AppError::BadRequest(
                "Discount price must be less than the regular price".to_string(),
            ));
        }
    }

    let now = Utc::now().to_rfc3339();
    let is_featured = req.is_featured.unwrap_or(existing.is_featured);
    let is_best_seller = req.is_best_seller.unwrap_or(existing.is_best_seller);

    sqlx::query(
        r#"
        UPDATE products SET
            name = ?,
            description = ?,
            price = ?,
            discount_price = ?,
            category = ?,
            image_url = ?,
            stock_quantity = ?,
            is_featured = ?,
            is_best_seller = ?,
            updated_at = ?
        WHERE id = ?
        "#,
    )
    .bind(req.name.trim())
    .bind(req.description.trim())
    .bind(req.price)
    .bind(req.discount_price)
    .bind(req.category.trim())
    .bind(req.image_url.trim())
    .bind(req.stock_quantity)
    .bind(is_featured)
    .bind(is_best_seller)
    .bind(&now)
    .bind(id)
    .execute(pool)
    .await?;

    get_product_by_id(pool, id).await
}

pub async fn delete_product(pool: &SqlitePool, id: &str) -> Result<(), AppError> {
    let result = sqlx::query("DELETE FROM products WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("Product '{}' not found", id)));
    }

    Ok(())
}

pub async fn list_categories(pool: &SqlitePool) -> Result<Vec<CategorySummary>, AppError> {
    let categories = sqlx::query_as::<_, CategorySummary>(
        "SELECT category AS name, COUNT(*) AS count FROM products GROUP BY category ORDER BY count DESC, name ASC",
    )
    .fetch_all(pool)
    .await?;

    Ok(categories)
}

pub async fn get_dashboard_stats(pool: &SqlitePool) -> Result<DashboardStats, AppError> {
    let total_products: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM products")
        .fetch_one(pool)
        .await?;

    let total_categories: (i64,) =
        sqlx::query_as("SELECT COUNT(DISTINCT category) FROM products")
            .fetch_one(pool)
            .await?;

    let total_inventory_value: (Option<f64>,) = sqlx::query_as(
        "SELECT SUM(COALESCE(discount_price, price) * stock_quantity) FROM products",
    )
    .fetch_one(pool)
    .await?;

    let low_stock_count: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM products WHERE stock_quantity > 0 AND stock_quantity <= 10")
            .fetch_one(pool)
            .await?;

    let out_of_stock_count: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM products WHERE stock_quantity = 0")
            .fetch_one(pool)
            .await?;

    let low_stock_products = sqlx::query_as::<_, Product>(
        "SELECT * FROM products WHERE stock_quantity <= 10 ORDER BY stock_quantity ASC LIMIT 6",
    )
    .fetch_all(pool)
    .await?;

    let recent_products = sqlx::query_as::<_, Product>(
        "SELECT * FROM products ORDER BY created_at DESC LIMIT 5",
    )
    .fetch_all(pool)
    .await?;

    let category_breakdown = list_categories(pool).await?;

    Ok(DashboardStats {
        total_products: total_products.0,
        total_categories: total_categories.0,
        total_inventory_value: total_inventory_value.0.unwrap_or(0.0),
        low_stock_count: low_stock_count.0,
        out_of_stock_count: out_of_stock_count.0,
        low_stock_products,
        recent_products,
        category_breakdown,
    })
}

pub async fn subscribe_newsletter(
    pool: &SqlitePool,
    email: &str,
) -> Result<NewsletterResponse, AppError> {
    let normalized = email.trim().to_lowercase();
    let existing: Option<(String,)> =
        sqlx::query_as("SELECT id FROM newsletter_subscribers WHERE email = ?")
            .bind(&normalized)
            .fetch_optional(pool)
            .await?;

    if existing.is_some() {
        return Ok(NewsletterResponse {
            message: "You are already subscribed to REDORA updates.".to_string(),
            email: normalized,
        });
    }

    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO newsletter_subscribers (id, email, subscribed_at) VALUES (?, ?, ?)",
    )
    .bind(&id)
    .bind(&normalized)
    .bind(&now)
    .execute(pool)
    .await?;

    Ok(NewsletterResponse {
        message: "Welcome to REDORA! You are now subscribed.".to_string(),
        email: normalized,
    })
}
