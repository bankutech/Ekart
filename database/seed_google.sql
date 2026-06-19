USE electronics_ecommerce;

-- Delete old products and images (cascade will handle child rows in related tables usually, but we can explicitly clear products)
DELETE FROM product_images;
DELETE FROM products;

-- Insert Google products
INSERT INTO products (id, name, description, price, category_id, brand, model, sku, stock_quantity, featured) VALUES
(1, 'Google Pixel 9 Pro', 'The best of Google AI, elegantly designed. Featuring an advanced camera system, incredible battery life, and the new Tensor G4 chip.', 999.00, 1, 'Google', 'Pixel 9 Pro', 'GGL-P9P-01', 50, TRUE),
(2, 'Google Pixel Watch 3', 'Experience personalized health and fitness tracking with the beautiful new Pixel Watch 3. Features premium metallic finishes and deep Google integration.', 349.99, 8, 'Google', 'Pixel Watch 3', 'GGL-PW3-01', 35, TRUE),
(3, 'Google Pixel Buds Pro', 'Premium immersive sound with active noise cancellation. Designed for a comfortable, secure fit with crystal clear calling.', 199.99, 4, 'Google', 'Pixel Buds Pro', 'GGL-PBP-01', 100, TRUE),
(4, 'Google Nest Hub Max', 'Keep your family connected and your home controlled. Featuring a 10-inch smart display with built-in Nest Cam and stereo speakers.', 229.00, 7, 'Google', 'Nest Hub Max', 'GGL-NHM-01', 20, TRUE);

-- Insert images for Google products
INSERT INTO product_images (product_id, image_url, alt_text, is_primary) VALUES
(1, 'http://localhost:5000/uploads/google_pixel_phone.png', 'Google Pixel 9 Pro', TRUE),
(2, 'http://localhost:5000/uploads/google_pixel_watch.png', 'Google Pixel Watch 3', TRUE),
(3, 'http://localhost:5000/uploads/google_pixel_buds.png', 'Google Pixel Buds Pro', TRUE),
(4, 'http://localhost:5000/uploads/google_nest_hub.png', 'Google Nest Hub Max', TRUE);
