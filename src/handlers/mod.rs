use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use validator::Validate;

use crate::{
    errors::AppError,
    middleware::AppState,
    models::{
        CategorySummary, CreateProductRequest, DashboardStats, LoginRequest, LoginResponse,
        NewsletterRequest, NewsletterResponse, PaginatedProductsResponse, Product, ProductQuery,
        UpdateProductRequest,
    },
    services,
};

pub async fn get_products(
    State(state): State<AppState>,
    Query(query): Query<ProductQuery>,
) -> Result<Json<PaginatedProductsResponse>, AppError> {
    let result = services::list_products(&state.pool, query).await?;
    Ok(Json(result))
}

pub async fn get_product(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Product>, AppError> {
    let product = services::get_product_by_id(&state.pool, &id).await?;
    Ok(Json(product))
}

pub async fn create_product(
    State(state): State<AppState>,
    Json(payload): Json<CreateProductRequest>,
) -> Result<(StatusCode, Json<Product>), AppError> {
    payload
        .validate()
        .map_err(|e| AppError::BadRequest(e.to_string()))?;

    let product = services::create_product(&state.pool, payload).await?;
    Ok((StatusCode::CREATED, Json(product)))
}

pub async fn update_product(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateProductRequest>,
) -> Result<Json<Product>, AppError> {
    payload
        .validate()
        .map_err(|e| AppError::BadRequest(e.to_string()))?;

    let product = services::update_product(&state.pool, &id, payload).await?;
    Ok(Json(product))
}

pub async fn delete_product(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<StatusCode, AppError> {
    services::delete_product(&state.pool, &id).await?;
    Ok(StatusCode::NO_CONTENT)
}

pub async fn get_categories(
    State(state): State<AppState>,
) -> Result<Json<Vec<CategorySummary>>, AppError> {
    let categories = services::list_categories(&state.pool).await?;
    Ok(Json(categories))
}

pub async fn get_stats(
    State(state): State<AppState>,
) -> Result<Json<DashboardStats>, AppError> {
    let stats = services::get_dashboard_stats(&state.pool).await?;
    Ok(Json(stats))
}

pub async fn subscribe_newsletter(
    State(state): State<AppState>,
    Json(payload): Json<NewsletterRequest>,
) -> Result<(StatusCode, Json<NewsletterResponse>), AppError> {
    payload
        .validate()
        .map_err(|e| AppError::BadRequest(e.to_string()))?;

    let res = services::subscribe_newsletter(&state.pool, &payload.email).await?;
    Ok((StatusCode::CREATED, Json(res)))
}

pub async fn admin_login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, AppError> {
    if payload.username == state.config.admin_username
        && payload.password == state.config.admin_password
    {
        Ok(Json(LoginResponse {
            token: state.config.admin_token.clone(),
            username: state.config.admin_username.clone(),
        }))
    } else {
        Err(AppError::Unauthorized(
            "Invalid username or password".to_string(),
        ))
    }
}
