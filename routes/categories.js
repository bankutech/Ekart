const express = require('express');
const { body, validationResult } = require('express-validator');
const db = new Proxy({}, { get: (t, p) => typeof global.db[p] === 'function' ? global.db[p].bind(global.db) : global.db[p] });
const { authenticateToken } = require('./auth');
const router = express.Router();

// Get all categories
router.get('/', async (req, res) => {
  try {
    const [categories] = await db.query(
      `SELECT c.*, 
       (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count,
       (SELECT name FROM categories WHERE id = c.parent_id) as parent_name
       FROM categories c
       ORDER BY c.name`
    );

    res.json({ categories });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Server error fetching categories' });
  }
});

// Get single category by ID
router.get('/:id', async (req, res) => {
  try {
    const categoryId = req.params.id;

    const [categories] = await db.query(
      `SELECT c.*, 
       (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count,
       (SELECT name FROM categories WHERE id = c.parent_id) as parent_name
       FROM categories c
       WHERE c.id = ?`,
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const category = categories[0];

    // Get subcategories
    const [subcategories] = await db.query(
      `SELECT *, (SELECT COUNT(*) FROM products WHERE category_id = id AND is_active = TRUE) as product_count
       FROM categories WHERE parent_id = ? ORDER BY name`,
      [categoryId]
    );
    category.subcategories = subcategories;

    res.json(category);
  } catch (error) {
    console.error('Get category error:', error);
    res.status(500).json({ message: 'Server error fetching category' });
  }
});

// Create new category (admin only)
router.post('/', authenticateToken, [
  body('name').notEmpty().withMessage('Category name is required'),
  body('description').optional().isString(),
  body('parentId').optional().isInt(),
  body('imageUrl').optional().isString()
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

    const { name, description, parentId, imageUrl } = req.body;

    // Check if category name already exists
    const [existingCategories] = await db.query(
      'SELECT id FROM categories WHERE name = ?',
      [name]
    );

    if (existingCategories.length > 0) {
      return res.status(400).json({ message: 'Category with this name already exists' });
    }

    // If parentId is provided, check if it exists
    if (parentId) {
      const [parentCategories] = await db.query(
        'SELECT id FROM categories WHERE id = ?',
        [parentId]
      );

      if (parentCategories.length === 0) {
        return res.status(400).json({ message: 'Parent category not found' });
      }
    }

    // Insert category
    const [result] = await db.query(
      'INSERT INTO categories (name, description, parent_id, image_url) VALUES (?, ?, ?, ?)',
      [name, description, parentId, imageUrl]
    );

    res.status(201).json({
      message: 'Category created successfully',
      categoryId: result.insertId
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ message: 'Server error creating category' });
  }
});

// Update category (admin only)
router.put('/:id', authenticateToken, [
  body('name').optional().notEmpty().withMessage('Category name cannot be empty'),
  body('description').optional().isString(),
  body('parentId').optional().isInt(),
  body('imageUrl').optional().isString()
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

    const categoryId = req.params.id;
    const { name, description, parentId, imageUrl } = req.body;

    // Check if category exists
    const [categories] = await db.query(
      'SELECT id FROM categories WHERE id = ?',
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    // Build update query dynamically
    const updateFields = [];
    const updateValues = [];

    if (name !== undefined) {
      // Check if name is already taken by another category
      const [existingCategories] = await db.query(
        'SELECT id FROM categories WHERE name = ? AND id != ?',
        [name, categoryId]
      );
      if (existingCategories.length > 0) {
        return res.status(400).json({ message: 'Category name already taken' });
      }
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    if (parentId !== undefined) {
      // Prevent setting self as parent
      if (parentId == categoryId) {
        return res.status(400).json({ message: 'Category cannot be its own parent' });
      }
      updateFields.push('parent_id = ?');
      updateValues.push(parentId);
    }
    if (imageUrl !== undefined) {
      updateFields.push('image_url = ?');
      updateValues.push(imageUrl);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ message: 'No fields to update' });
    }

    updateValues.push(categoryId);

    await db.query(
      `UPDATE categories SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({ message: 'Category updated successfully' });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ message: 'Server error updating category' });
  }
});

// Delete category (admin only)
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

    const categoryId = req.params.id;

    // Check if category exists
    const [categories] = await db.query(
      'SELECT id FROM categories WHERE id = ?',
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({ message: 'Category not found' });
    }

    // Check if category has products
    const [products] = await db.query(
      'SELECT COUNT(*) as count FROM products WHERE category_id = ? AND is_active = TRUE',
      [categoryId]
    );

    if (products[0].count > 0) {
      return res.status(400).json({ message: 'Cannot delete category with active products' });
    }

    // Check if category has subcategories
    const [subcategories] = await db.query(
      'SELECT COUNT(*) as count FROM categories WHERE parent_id = ?',
      [categoryId]
    );

    if (subcategories[0].count > 0) {
      return res.status(400).json({ message: 'Cannot delete category with subcategories' });
    }

    // Delete category
    await db.query(
      'DELETE FROM categories WHERE id = ?',
      [categoryId]
    );

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: 'Server error deleting category' });
  }
});

// Get category tree (hierarchical structure)
router.get('/tree/all', async (req, res) => {
  try {
    const [categories] = await db.query(
      `SELECT c.*, 
       (SELECT COUNT(*) FROM products WHERE category_id = c.id AND is_active = TRUE) as product_count
       FROM categories c
       ORDER BY c.name`
    );

    // Build tree structure
    const categoryMap = {};
    const rootCategories = [];

    // Create map of categories
    categories.forEach(category => {
      categoryMap[category.id] = { ...category, subcategories: [] };
    });

    // Build tree
    categories.forEach(category => {
      if (category.parent_id) {
        if (categoryMap[category.parent_id]) {
          categoryMap[category.parent_id].subcategories.push(categoryMap[category.id]);
        }
      } else {
        rootCategories.push(categoryMap[category.id]);
      }
    });

    res.json({ categories: rootCategories });
  } catch (error) {
    console.error('Get category tree error:', error);
    res.status(500).json({ message: 'Server error fetching category tree' });
  }
});

module.exports = router;
