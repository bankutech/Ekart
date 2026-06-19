const express = require('express');
const { body, validationResult, query } = require('express-validator');
const db = new Proxy({}, { get: (t, p) => typeof global.db[p] === 'function' ? global.db[p].bind(global.db) : global.db[p] });
const { authenticateToken } = require('./auth');
const router = express.Router();

// Get all products with filtering and pagination
router.get('/', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('category').optional().isInt(),
  query('minPrice').optional().isFloat({ min: 0 }),
  query('maxPrice').optional().isFloat({ min: 0 }),
  query('search').optional().isString(),
  query('brand').optional().isString(),
  query('featured').optional().isBoolean(),
  query('sort').optional().isIn(['price_asc', 'price_desc', 'name_asc', 'name_desc', 'newest'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { category, minPrice, maxPrice, search, brand, featured, sort } = req.query;

    // Build WHERE clause
    const whereConditions = ['p.is_active = TRUE'];
    const queryParams = [];

    if (category) {
      whereConditions.push('p.category_id = ?');
      queryParams.push(category);
    }

    if (minPrice) {
      whereConditions.push('p.price >= ?');
      queryParams.push(minPrice);
    }

    if (maxPrice) {
      whereConditions.push('p.price <= ?');
      queryParams.push(maxPrice);
    }

    if (search) {
      whereConditions.push('(p.name LIKE ? OR p.description LIKE ? OR p.brand LIKE ?)');
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern);
    }

    if (brand) {
      whereConditions.push('p.brand = ?');
      queryParams.push(brand);
    }

    if (featured !== undefined) {
      whereConditions.push('p.featured = ?');
      queryParams.push(featured === 'true');
    }

    // Build ORDER BY clause
    let orderBy = 'p.created_at DESC';
    switch (sort) {
      case 'price_asc':
        orderBy = 'p.price ASC';
        break;
      case 'price_desc':
        orderBy = 'p.price DESC';
        break;
      case 'name_asc':
        orderBy = 'p.name ASC';
        break;
      case 'name_desc':
        orderBy = 'p.name DESC';
        break;
      case 'newest':
        orderBy = 'p.created_at DESC';
        break;
    }

    // Get total count
    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM products p WHERE ${whereConditions.join(' AND ')}`,
      queryParams
    );

    // Get products with images
    const [products] = await db.query(
      `SELECT p.*, c.name as category_name,
       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    // Get all images for each product
    for (let product of products) {
      const [images] = await db.query(
        'SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order',
        [product.id]
      );
      product.images = images;
    }

    res.json({
      products,
      pagination: {
        page,
        limit,
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / limit)
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ message: 'Server error fetching products' });
  }
});

// Get single product by ID
router.get('/:id', async (req, res) => {
  try {
    const productId = req.params.id;

    const [products] = await db.query(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.id = ? AND p.is_active = TRUE`,
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const product = products[0];

    // Get product images
    const [images] = await db.query(
      'SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order',
      [productId]
    );
    product.images = images;

    // Get product specifications
    const [specifications] = await db.query(
      'SELECT * FROM product_specifications WHERE product_id = ?',
      [productId]
    );
    product.specifications = specifications;

    // Get product reviews
    const [reviews] = await db.query(
      `SELECT r.*, u.first_name, u.last_name
       FROM reviews r
       LEFT JOIN users u ON r.user_id = u.id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );
    product.reviews = reviews;

    // Calculate average rating
    const [ratingResult] = await db.query(
      'SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews FROM reviews WHERE product_id = ?',
      [productId]
    );
    product.averageRating = ratingResult[0].avg_rating || 0;
    product.totalReviews = ratingResult[0].total_reviews || 0;

    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Server error fetching product' });
  }
});

// Create new product (admin only)
router.post('/', authenticateToken, [
  body('name').notEmpty().withMessage('Product name is required'),
  body('description').notEmpty().withMessage('Product description is required'),
  body('price').isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('categoryId').optional().isInt(),
  body('brand').optional().isString(),
  body('model').optional().isString(),
  body('sku').notEmpty().withMessage('SKU is required'),
  body('stockQuantity').optional().isInt({ min: 0 }),
  body('weight').optional().isFloat({ min: 0 }),
  body('dimensions').optional().isString(),
  body('color').optional().isString(),
  body('warrantyPeriod').optional().isInt({ min: 0 }),
  body('featured').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if user is admin
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const {
      name, description, price, categoryId, brand, model, sku,
      stockQuantity, weight, dimensions, color, warrantyPeriod, featured
    } = req.body;

    // Check if SKU already exists
    const [existingProducts] = await db.query(
      'SELECT id FROM products WHERE sku = ?',
      [sku]
    );

    if (existingProducts.length > 0) {
      return res.status(400).json({ message: 'Product with this SKU already exists' });
    }

    // Insert product
    const [result] = await db.query(
      `INSERT INTO products (name, description, price, category_id, brand, model, sku, 
       stock_quantity, weight, dimensions, color, warranty_period, featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, description, price, categoryId, brand, model, sku,
       stockQuantity || 0, weight, dimensions, color, warrantyPeriod || 12, featured || false]
    );

    res.status(201).json({
      message: 'Product created successfully',
      productId: result.insertId
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Server error creating product' });
  }
});

// Update product (admin only)
router.put('/:id', authenticateToken, [
  body('name').optional().notEmpty().withMessage('Product name cannot be empty'),
  body('description').optional().notEmpty().withMessage('Product description cannot be empty'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('categoryId').optional().isInt(),
  body('brand').optional().isString(),
  body('model').optional().isString(),
  body('stockQuantity').optional().isInt({ min: 0 }),
  body('weight').optional().isFloat({ min: 0 }),
  body('dimensions').optional().isString(),
  body('color').optional().isString(),
  body('warrantyPeriod').optional().isInt({ min: 0 }),
  body('featured').optional().isBoolean(),
  body('isActive').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if user is admin
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const productId = req.params.id;
    const {
      name, description, price, categoryId, brand, model, stockQuantity,
      weight, dimensions, color, warrantyPeriod, featured, isActive
    } = req.body;

    // Check if product exists
    const [products] = await db.query(
      'SELECT id FROM products WHERE id = ?',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Build update query dynamically
    const updateFields = [];
    const updateValues = [];

    if (name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    if (price !== undefined) {
      updateFields.push('price = ?');
      updateValues.push(price);
    }
    if (categoryId !== undefined) {
      updateFields.push('category_id = ?');
      updateValues.push(categoryId);
    }
    if (brand !== undefined) {
      updateFields.push('brand = ?');
      updateValues.push(brand);
    }
    if (model !== undefined) {
      updateFields.push('model = ?');
      updateValues.push(model);
    }
    if (stockQuantity !== undefined) {
      updateFields.push('stock_quantity = ?');
      updateValues.push(stockQuantity);
    }
    if (weight !== undefined) {
      updateFields.push('weight = ?');
      updateValues.push(weight);
    }
    if (dimensions !== undefined) {
      updateFields.push('dimensions = ?');
      updateValues.push(dimensions);
    }
    if (color !== undefined) {
      updateFields.push('color = ?');
      updateValues.push(color);
    }
    if (warrantyPeriod !== undefined) {
      updateFields.push('warranty_period = ?');
      updateValues.push(warrantyPeriod);
    }
    if (featured !== undefined) {
      updateFields.push('featured = ?');
      updateValues.push(featured);
    }
    if (isActive !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(isActive);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updateValues.push(productId);

    await db.query(
      `UPDATE products SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Server error updating product' });
  }
});

// Delete product (admin only)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const productId = req.params.id;

    // Check if product exists
    const [products] = await db.query(
      'SELECT id FROM products WHERE id = ?',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Soft delete by setting is_active to false
    await db.query(
      'UPDATE products SET is_active = FALSE WHERE id = ?',
      [productId]
    );

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Server error deleting product' });
  }
});

// Get featured products
router.get('/featured/all', async (req, res) => {
  try {
    const [products] = await db.query(
      `SELECT p.*, c.name as category_name,
       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as primary_image
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.is_active = TRUE AND p.featured = TRUE
       ORDER BY p.created_at DESC
       LIMIT 10`
    );

    res.json({ products });
  } catch (error) {
    console.error('Get featured products error:', error);
    res.status(500).json({ message: 'Server error fetching featured products' });
  }
});

module.exports = router;
