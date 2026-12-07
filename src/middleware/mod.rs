use axum::{
    extract::{Request, State},
    http::header,
    middleware::Next,
    response::Response,
};

use crate::{config::AppConfig, errors::AppError};

#[derive(Clone)]
pub struct AppState {
    pub pool: sqlx::SqlitePool,
    pub config: AppConfig,
}

pub async fn require_admin_auth(
    State(state): State<AppState>,
    req: Request,
    next: Next,
) -> Result<Response, AppError> {
    let auth_header = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok());

    match auth_header {
        Some(value) if value.starts_with("Bearer ") => {
            let token = value.trim_start_matches("Bearer ").trim();
            if token == state.config.admin_token {
                Ok(next.run(req).await)
            } else {
                Err(AppError::Unauthorized("Invalid admin token".to_string()))
            }
        }
        _ => Err(AppError::Unauthorized(
            "Missing or invalid Authorization header".to_string(),
        )),
    }
}
