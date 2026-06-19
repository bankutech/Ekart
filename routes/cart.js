const express = require('express');
const { body, validationResult } = require('express-validator');
const db = new Proxy({}, { get: (t, p) => typeof global.db[p] === 'function' ? global.db[p].bind(global.db) : global.db[p] });
const { authenticateToken } = require('./auth');
const router = express.Router();

// Get user's cart
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [cartItems] = await db.query(
      `SELECT c.*, p.name, p.price, p.stock_quantity,
       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as image_url,
       (c.quantity * p.price) as total_price
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ? AND p.is_active = TRUE
       ORDER BY c.created_at DESC`,
      [req.user.userId]
    );

    // Calculate cart total
    const cartTotal = cartItems.reduce((total, item) => total + parseFloat(item.total_price), 0);

    res.json({
      cartItems,
      cartTotal,
      itemCount: cartItems.length
    });
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ message: 'Server error fetching cart' });
  }
});

// Add item to cart
router.post('/add', authenticateToken, [
  body('productId').isInt({ min: 1 }).withMessage('Valid product ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId, quantity } = req.body;

    // Check if product exists and is active
    const [products] = await db.query(
      'SELECT id, name, stock_quantity, is_active FROM products WHERE id = ?',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const product = products[0];

    if (!product.is_active) {
      return res.status(400).json({ message: 'Product is not available' });
    }

    if (product.stock_quantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock available' });
    }

    // Check if item already exists in cart
    const [existingItems] = await db.query(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [req.user.userId, productId]
    );

    if (existingItems.length > 0) {
      // Update existing item quantity
      const newQuantity = existingItems[0].quantity + quantity;
      
      if (product.stock_quantity < newQuantity) {
        return res.status(400).json({ message: 'Insufficient stock available' });
      }

      await db.query(
        'UPDATE cart SET quantity = ? WHERE id = ?',
        [newQuantity, existingItems[0].id]
      );

      res.json({
        message: 'Cart item updated successfully',
        quantity: newQuantity
      });
    } else {
      // Add new item to cart
      const [result] = await db.query(
        'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
        [req.user.userId, productId, quantity]
      );

      res.status(201).json({
        message: 'Item added to cart successfully',
        cartItemId: result.insertId,
        quantity
      });
    }
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ message: 'Server error adding item to cart' });
  }
});

// Update cart item quantity
router.put('/update/:itemId', authenticateToken, [
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const itemId = req.params.itemId;
    const { quantity } = req.body;

    // Check if cart item exists and belongs to user
    const [cartItems] = await db.query(
      `SELECT c.id, c.product_id, c.quantity, p.stock_quantity
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.id = ? AND c.user_id = ?`,
      [itemId, req.user.userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    const cartItem = cartItems[0];

    if (cartItem.stock_quantity < quantity) {
      return res.status(400).json({ message: 'Insufficient stock available' });
    }

    // Update cart item
    await db.query(
      'UPDATE cart SET quantity = ? WHERE id = ?',
      [quantity, itemId]
    );

    res.json({
      message: 'Cart item updated successfully',
      quantity
    });
  } catch (error) {
    console.error('Update cart item error:', error);
    res.status(500).json({ message: 'Server error updating cart item' });
  }
});

// Remove item from cart
router.delete('/remove/:itemId', authenticateToken, async (req, res) => {
  try {
    const itemId = req.params.itemId;

    // Check if cart item exists and belongs to user
    const [cartItems] = await db.query(
      'SELECT id FROM cart WHERE id = ? AND user_id = ?',
      [itemId, req.user.userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    // Remove cart item
    await db.query(
      'DELETE FROM cart WHERE id = ?',
      [itemId]
    );

    res.json({ message: 'Item removed from cart successfully' });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ message: 'Server error removing item from cart' });
  }
});

// Clear cart
router.delete('/clear', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM cart WHERE user_id = ?',
      [req.user.userId]
    );

    res.json({ message: 'Cart cleared successfully' });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ message: 'Server error clearing cart' });
  }
});

// Get cart summary (total items, total price)
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const [result] = await db.query(
      `SELECT COUNT(*) as item_count, SUM(c.quantity * p.price) as total_price
       FROM cart c
       JOIN products p ON c.product_id = p.id
       WHERE c.user_id = ? AND p.is_active = TRUE`,
      [req.user.userId]
    );

    res.json({
      itemCount: result[0].item_count || 0,
      totalPrice: parseFloat(result[0].total_price) || 0
    });
  } catch (error) {
    console.error('Get cart summary error:', error);
    res.status(500).json({ message: 'Server error fetching cart summary' });
  }
});

// Move item to wishlist
router.post('/move-to-wishlist/:itemId', authenticateToken, async (req, res) => {
  try {
    const itemId = req.params.itemId;

    // Get cart item details
    const [cartItems] = await db.query(
      'SELECT product_id FROM cart WHERE id = ? AND user_id = ?',
      [itemId, req.user.userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    const productId = cartItems[0].product_id;

    // Check if item already in wishlist
    const [wishlistItems] = await db.query(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.userId, productId]
    );

    if (wishlistItems.length === 0) {
      // Add to wishlist
      await db.query(
        'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)',
        [req.user.userId, productId]
      );
    }

    // Remove from cart
    await db.query(
      'DELETE FROM cart WHERE id = ?',
      [itemId]
    );

    res.json({ message: 'Item moved to wishlist successfully' });
  } catch (error) {
    console.error('Move to wishlist error:', error);
    res.status(500).json({ message: 'Server error moving item to wishlist' });
  }
});

module.exports = router;
