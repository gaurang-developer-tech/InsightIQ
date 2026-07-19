CREATE TABLE IF NOT EXISTS sales_data (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL,
    customer_id VARCHAR(255) NOT NULL,
    product_category VARCHAR(255) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    region VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes to improve query performance for analytics
CREATE INDEX idx_sales_date ON sales_data(date);
CREATE INDEX idx_sales_category ON sales_data(product_category);
CREATE INDEX idx_sales_region ON sales_data(region);
