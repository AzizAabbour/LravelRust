use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use validator::Validate;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Product {
    pub id: String,
    pub name: String,
    pub description: String,
    pub price: f64,
    pub discount_price: Option<f64>,
    pub category: String,
    pub image_url: String,
    pub stock_quantity: i64,
    pub is_featured: bool,
    pub is_best_seller: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize, Validate)]
pub struct CreateProductRequest {
    #[validate(length(min = 2, max = 140, message = "Name must be between 2 and 140 characters"))]
    pub name: String,
    #[validate(length(min = 5, max = 2000, message = "Description must be between 5 and 2000 characters"))]
    pub description: String,
    #[validate(range(min = 0.01, message = "Price must be greater than 0"))]
    pub price: f64,
    #[validate(range(min = 0.0, message = "Discount price cannot be negative"))]
    pub discount_price: Option<f64>,
    #[validate(length(min = 2, max = 60, message = "Category must be between 2 and 60 characters"))]
    pub category: String,
    #[validate(url(message = "Image URL must be a valid URL"))]
    pub image_url: String,
    #[validate(range(min = 0, message = "Stock quantity cannot be negative"))]
    pub stock_quantity: i64,
    pub is_featured: Option<bool>,
    pub is_best_seller: Option<bool>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct UpdateProductRequest {
    #[validate(length(min = 2, max = 140, message = "Name must be between 2 and 140 characters"))]
    pub name: String,
    #[validate(length(min = 5, max = 2000, message = "Description must be between 5 and 2000 characters"))]
    pub description: String,
    #[validate(range(min = 0.01, message = "Price must be greater than 0"))]
    pub price: f64,
    #[validate(range(min = 0.0, message = "Discount price cannot be negative"))]
    pub discount_price: Option<f64>,
    #[validate(length(min = 2, max = 60, message = "Category must be between 2 and 60 characters"))]
    pub category: String,
    #[validate(url(message = "Image URL must be a valid URL"))]
    pub image_url: String,
    #[validate(range(min = 0, message = "Stock quantity cannot be negative"))]
    pub stock_quantity: i64,
    pub is_featured: Option<bool>,
    pub is_best_seller: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ProductQuery {
    pub search: Option<String>,
    pub category: Option<String>,
    pub sort: Option<String>,
    pub page: Option<i64>,
    pub limit: Option<i64>,
    pub featured: Option<bool>,
    pub best_seller: Option<bool>,
    pub on_sale: Option<bool>,
}

#[derive(Debug, Serialize)]
pub struct PaginatedProductsResponse {
    pub items: Vec<Product>,
    pub total: i64,
    pub page: i64,
    pub limit: i64,
    pub total_pages: i64,
}

#[derive(Debug, Serialize, FromRow)]
pub struct CategorySummary {
    pub name: String,
    pub count: i64,
}

#[derive(Debug, Serialize)]
pub struct DashboardStats {
    pub total_products: i64,
    pub total_categories: i64,
    pub total_inventory_value: f64,
    pub low_stock_count: i64,
    pub out_of_stock_count: i64,
    pub low_stock_products: Vec<Product>,
    pub recent_products: Vec<Product>,
    pub category_breakdown: Vec<CategorySummary>,
}

#[derive(Debug, Deserialize, Validate)]
pub struct NewsletterRequest {
    #[validate(email(message = "Please provide a valid email address"))]
    pub email: String,
}

#[derive(Debug, Serialize)]
pub struct NewsletterResponse {
    pub message: String,
    pub email: String,
}

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub username: String,
}
