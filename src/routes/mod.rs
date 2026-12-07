use axum::{
    Router, middleware,
    response::Redirect,
    routing::{get, post, put},
};
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};

use crate::{
    handlers,
    middleware::{AppState, require_admin_auth},
};

pub fn create_router(state: AppState) -> Router {
    let protected_admin_routes = Router::new()
        .route("/api/products", post(handlers::create_product))
        .route(
            "/api/products/{id}",
            put(handlers::update_product).delete(handlers::delete_product),
        )
        .layer(middleware::from_fn_with_state(
            state.clone(),
            require_admin_auth,
        ));

    let public_api_routes = Router::new()
        .route("/api/products", get(handlers::get_products))
        .route("/api/products/{id}", get(handlers::get_product))
        .route("/api/categories", get(handlers::get_categories))
        .route("/api/stats", get(handlers::get_stats))
        .route("/api/newsletter", post(handlers::subscribe_newsletter))
        .route("/api/admin/login", post(handlers::admin_login));

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let static_service = ServeDir::new("frontend")
        .not_found_service(ServeFile::new("frontend/index.html"));

    Router::new()
        .merge(public_api_routes)
        .merge(protected_admin_routes)
        .route("/admin", get(|| async { Redirect::permanent("/admin.html") }))
        .fallback_service(static_service)
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
