use chrono::Utc;
use sqlx::{SqlitePool, sqlite::SqlitePoolOptions};
use uuid::Uuid;

pub async fn init_pool(database_url: &str) -> Result<SqlitePool, sqlx::Error> {
    if let Some(path) = database_url.strip_prefix("sqlite:") {
        let clean_path = path.split('?').next().unwrap_or(path);
        if let Some(parent) = std::path::Path::new(clean_path).parent() {
            if !parent.as_os_str().is_empty() {
                let _ = std::fs::create_dir_all(parent);
            }
        }
    }

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect(database_url)
        .await?;

    run_migrations(&pool).await?;
    seed_products(&pool).await?;

    Ok(pool)
}

async fn run_migrations(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let migration_sql = include_str!("../../database/migrations/001_init.sql");
    sqlx::raw_sql(migration_sql).execute(pool).await?;
    Ok(())
}

async fn seed_products(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM products")
        .fetch_one(pool)
        .await?;

    if count.0 > 0 {
        return Ok(());
    }

    let now = Utc::now().to_rfc3339();
    let sample_products = vec![
        (
            "REDORA Aero Wireless Headphones",
            "Flagship active noise-cancelling over-ear headphones with 45-hour battery life, spatial audio, and plush memory foam earcups.",
            299.00,
            Some(249.00),
            "Audio",
            "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
            34,
            true,
            true,
        ),
        (
            "REDORA Chrono S1 Smartwatch",
            "Sapphire crystal AMOLED smartwatch with dual-band GPS, ECG sensor, titanium bezel, and 10-day battery endurance.",
            389.00,
            Some(329.00),
            "Wearables",
            "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
            18,
            true,
            true,
        ),
        (
            "Crimson Mechanical Keyboard 75%",
            "Hot-swappable gasket-mounted mechanical keyboard with CNC aluminum chassis, PBT keycaps, and tri-mode wireless.",
            179.00,
            None,
            "Accessories",
            "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
            42,
            true,
            false,
        ),
        (
            "REDORA Studio Desk Lamp",
            "Minimalist architectural LED task lamp with stepless dimming, CRI 97+ color accuracy, and wireless Qi charging base.",
            129.00,
            Some(99.00),
            "Home & Living",
            "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
            7,
            false,
            true,
        ),
        (
            "Veloce Carbon Running Sneakers",
            "Ultralight road running shoes engineered with a carbon-fiber propulsion plate and breathable engineered mesh.",
            195.00,
            Some(159.00),
            "Footwear",
            "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
            25,
            true,
            true,
        ),
        (
            "REDORA Nomad Leather Backpack",
            "Full-grain Italian leather commuter backpack with padded 16-inch laptop sleeve, hidden passport pocket, and weatherproof zippers.",
            245.00,
            None,
            "Bags & Travel",
            "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
            14,
            false,
            false,
        ),
        (
            "Pulse Mini Portable Speaker",
            "IP67 waterproof 360-degree Bluetooth speaker delivering deep bass and 18 hours of continuous playback.",
            89.00,
            Some(69.00),
            "Audio",
            "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80",
            56,
            false,
            true,
        ),
        (
            "REDORA Precision Espresso Mug Set",
            "Double-walled borosilicate glass espresso cups (set of 4) designed to keep crema intact and hands cool.",
            48.00,
            None,
            "Home & Living",
            "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80",
            6,
            false,
            false,
        ),
        (
            "Apex Polarized Aviator Sunglasses",
            "Handcrafted Japanese titanium frames with anti-reflective polarized lenses and 100% UVA/UVB protection.",
            165.00,
            Some(135.00),
            "Accessories",
            "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80",
            29,
            true,
            false,
        ),
        (
            "REDORA MagSafe Power Bank 10K",
            "Slim anodized aluminum 10,000mAh magnetic wireless power bank with 20W USB-C fast charging.",
            79.00,
            None,
            "Electronics",
            "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80",
            4,
            false,
            true,
        ),
        (
            "Lumiere Mirrorless Camera Strap",
            "Quick-release woven nylon and vegetable-tanned leather camera strap rated up to 90kg.",
            59.00,
            Some(45.00),
            "Accessories",
            "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80",
            31,
            false,
            false,
        ),
        (
            "REDORA UltraWide USB-C Hub",
            "8-in-1 aluminum USB-C hub featuring dual 4K HDMI, 100W PD pass-through, 2.5GbE Ethernet, and UHS-II SD reader.",
            115.00,
            Some(89.00),
            "Electronics",
            "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=800&q=80",
            22,
            true,
            false,
        ),
    ];

    for (
        name,
        description,
        price,
        discount_price,
        category,
        image_url,
        stock_quantity,
        is_featured,
        is_best_seller,
    ) in sample_products
    {
        let id = Uuid::new_v4().to_string();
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
        .bind(name)
        .bind(description)
        .bind(price)
        .bind(discount_price)
        .bind(category)
        .bind(image_url)
        .bind(stock_quantity)
        .bind(is_featured)
        .bind(is_best_seller)
        .bind(&now)
        .bind(&now)
        .execute(pool)
        .await?;
    }

    tracing::info!("Seeded 12 REDORA products into SQLite database");
    Ok(())
}
