const express = require('express');
const { body, validationResult, query } = require('express-validator');
const db = new Proxy({}, { get: (t, p) => typeof global.db[p] === 'function' ? global.db[p].bind(global.db) : global.db[p] });
const { authenticateToken } = require('./auth');
const router = express.Router();

// Get all users (admin only)
router.get('/', authenticateToken, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('role').optional().isIn(['customer', 'admin']),
  query('search').optional().isString()
], async (req, res) => {
  try {
    // Check if user is admin
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { role, search } = req.query;

    // Build WHERE clause
    const whereConditions = [];
    const queryParams = [];

    if (role) {
      whereConditions.push('role = ?');
      queryParams.push(role);
    }

    if (search) {
      whereConditions.push('(email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)');
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      queryParams
    );

    // Get users
    const [usersList] = await db.query(
      `SELECT id, first_name, last_name, email, phone, city, state, country, role, created_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );

    res.json({
      users: usersList,
      pagination: {
        page,
        limit,
        total: countResult[0].total,
        totalPages: Math.ceil(countResult[0].total / limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error fetching users' });
  }
});

// Get single user by ID (admin only)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin or requesting own profile
    const [currentUser] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (currentUser.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isAdmin = currentUser[0].role === 'admin';
    const isOwnProfile = req.user.userId == req.params.id;

    if (!isAdmin && !isOwnProfile) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const userId = req.params.id;

    const [users] = await db.query(
      'SELECT id, first_name, last_name, email, phone, address, city, state, postal_code, country, role, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];

    // Get user's order statistics
    if (isAdmin || isOwnProfile) {
      const [orderStats] = await db.query(
        `SELECT 
           COUNT(*) as total_orders,
           SUM(total_amount) as total_spent,
           COUNT(CASE WHEN status = 'delivered' THEN 1 END) as completed_orders
         FROM orders WHERE user_id = ?`,
        [userId]
      );

      user.orderStats = orderStats[0];
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error fetching user' });
  }
});

// Update user role (admin only)
router.put('/:id/role', authenticateToken, [
  body('role').isIn(['customer', 'admin']).withMessage('Valid role is required')
], async (req, res) => {
  try {
    // Check if user is admin
    const [users] = await db.query(
      'SELECT role FROM users WHERE id = ?',
      [req.user.userId]
    );

    if (users.length === 0 || users[0].role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const userId = req.params.id;
    const { role } = req.body;

    // Prevent admin from changing their own role
    if (req.user.userId == userId) {
      return res.status(400).json({ message: 'Cannot change your own role' });
    }

    // Check if user exists
    const [targetUsers] = await db.query(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );

    if (targetUsers.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Update user role
    await db.query(
      'UPDATE users SET role = ? WHERE id = ?',
      [role, userId]
    );

    res.json({ message: 'User role updated successfully' });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error updating user role' });
  }
});

// Delete user (admin only)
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

    const userId = req.params.id;

    // Prevent admin from deleting themselves
    if (req.user.userId == userId) {
      return res.status(400).json({ message: 'Cannot delete your own account' });
    }

    // Check if user exists
    const [targetUsers] = await db.query(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );

    if (targetUsers.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user has active orders
    const [activeOrders] = await db.query(
      "SELECT COUNT(*) as count FROM orders WHERE user_id = ? AND status NOT IN ('delivered', 'cancelled')",
      [userId]
    );

    if (activeOrders[0].count > 0) {
      return res.status(400).json({ message: 'Cannot delete user with active orders' });
    }

    // Delete user (cascade will handle related records)
    await db.query(
      'DELETE FROM users WHERE id = ?',
      [userId]
    );

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error deleting user' });
  }
});

// Get user's wishlist
router.get('/wishlist/items', authenticateToken, async (req, res) => {
  try {
    const [wishlistItems] = await db.query(
      `SELECT w.*, p.name, p.price, p.stock_quantity,
       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as image_url,
       c.name as category_name
       FROM wishlist w
       JOIN products p ON w.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE w.user_id = ? AND p.is_active = TRUE
       ORDER BY w.created_at DESC`,
      [req.user.userId]
    );

    res.json({ wishlistItems });
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({ message: 'Server error fetching wishlist' });
  }
});

// Add item to wishlist
router.post('/wishlist/add', authenticateToken, [
  body('productId').isInt({ min: 1 }).withMessage('Valid product ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { productId } = req.body;

    // Check if product exists and is active
    const [products] = await db.query(
      'SELECT id, name FROM products WHERE id = ? AND is_active = TRUE',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check if item already in wishlist
    const [existingItems] = await db.query(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [req.user.userId, productId]
    );

    if (existingItems.length > 0) {
      return res.status(400).json({ message: 'Item already in wishlist' });
    }

    // Add to wishlist
    const [result] = await db.query(
      'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)',
      [req.user.userId, productId]
    );

    res.status(201).json({
      message: 'Item added to wishlist successfully',
      wishlistItemId: result.insertId
    });
  } catch (error) {
    console.error('Add to wishlist error:', error);
    res.status(500).json({ message: 'Server error adding item to wishlist' });
  }
});

// Remove item from wishlist
router.delete('/wishlist/remove/:itemId', authenticateToken, async (req, res) => {
  try {
    const itemId = req.params.itemId;

    // Check if wishlist item exists and belongs to user
    const [wishlistItems] = await db.query(
      'SELECT id FROM wishlist WHERE id = ? AND user_id = ?',
      [itemId, req.user.userId]
    );

    if (wishlistItems.length === 0) {
      return res.status(404).json({ message: 'Wishlist item not found' });
    }

    // Remove from wishlist
    await db.query(
      'DELETE FROM wishlist WHERE id = ?',
      [itemId]
    );

    res.json({ message: 'Item removed from wishlist successfully' });
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({ message: 'Server error removing item from wishlist' });
  }
});

// Move wishlist item to cart
router.post('/wishlist/move-to-cart/:itemId', authenticateToken, async (req, res) => {
  try {
    const itemId = req.params.itemId;

    // Get wishlist item details
    const [wishlistItems] = await db.query(
      `SELECT w.product_id, p.stock_quantity
       FROM wishlist w
       JOIN products p ON w.product_id = p.id
       WHERE w.id = ? AND w.user_id = ? AND p.is_active = TRUE`,
      [itemId, req.user.userId]
    );

    if (wishlistItems.length === 0) {
      return res.status(404).json({ message: 'Wishlist item not found' });
    }

    const productId = wishlistItems[0].product_id;
    const stockQuantity = wishlistItems[0].stock_quantity;

    // Check if item already in cart
    const [cartItems] = await db.query(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [req.user.userId, productId]
    );

    if (cartItems.length > 0) {
      return res.status(400).json({ message: 'Item already in cart' });
    }

    if (stockQuantity < 1) {
      return res.status(400).json({ message: 'Product is out of stock' });
    }

    // Add to cart
    await db.query(
      'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
      [req.user.userId, productId, 1]
    );

    // Remove from wishlist
    await db.query(
      'DELETE FROM wishlist WHERE id = ?',
      [itemId]
    );

    res.json({ message: 'Item moved to cart successfully' });
  } catch (error) {
    console.error('Move to cart error:', error);
    res.status(500).json({ message: 'Server error moving item to cart' });
  }
});

module.exports = router;
