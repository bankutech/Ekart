import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import axios from 'axios';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { 
  Heart, 
  ShoppingCart, 
  Trash2, 
  Package 
} from 'lucide-react';

const Wishlist = () => {
  const queryClient = useQueryClient();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();

  // Fetch wishlist items
  const { data: wishlistItems, isLoading } = useQuery(
    'wishlist',
    async () => {
      const response = await axios.get('/api/users/wishlist/items');
      return response.data.wishlistItems;
    },
    { enabled: isAuthenticated }
  );

  // Remove from wishlist mutation
  const removeFromWishlistMutation = useMutation(
    async (itemId) => {
      await axios.delete(`/api/users/wishlist/remove/${itemId}`);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wishlist');
      }
    }
  );

  // Move to cart mutation
  const moveToCartMutation = useMutation(
    async (itemId) => {
      await axios.post(`/api/users/wishlist/move-to-cart/${itemId}`);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wishlist');
        queryClient.invalidateQueries('cart');
      }
    }
  );

  const handleRemoveFromWishlist = async (itemId) => {
    await removeFromWishlistMutation.mutateAsync(itemId);
  };

  const handleMoveToCart = async (itemId) => {
    await moveToCartMutation.mutateAsync(itemId);
  };

  const handleAddToCart = async (productId) => {
    await addToCart(productId, 1);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Heart className="mx-auto h-24 w-24 text-gray-300 mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Please Sign In</h2>
          <p className="text-gray-600 mb-8">You need to be signed in to view your wishlist.</p>
          <a
            href="/login"
            className="inline-flex items-center bg-primary-600 text-white px-6 py-3 rounded-lg hover:bg-primary-700 transition-colors"
          >
            Sign In
          </a>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">My Wishlist</h1>

      {wishlistItems?.length === 0 ? (
        <div className="text-center py-16">
          <Heart className="mx-auto h-24 w-24 text-gray-300 mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Your wishlist is empty</h2>
          <p className="text-gray-600 mb-8">
            Start adding items you love to your wishlist!
          </p>
          <a
            href="/products"
            className="inline-flex items-center bg-primary-600 text-white px-6 py-3 rounded-lg hover:bg-primary-700 transition-colors"
          >
            Browse Products
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {wishlistItems?.map((item) => (
            <div key={item.id} className="product-card bg-white rounded-lg shadow-md overflow-hidden">
              <div className="relative">
                <a href={`/products/${item.product_id}`}>
                  <div className="image-zoom h-48 bg-gray-100 flex items-center justify-center">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="text-gray-400">
                        <Package className="h-16 w-16" />
                      </div>
                    )}
                  </div>
                </a>
                
                <button
                  onClick={() => handleRemoveFromWishlist(item.id)}
                  className="absolute top-2 right-2 p-2 bg-white bg-opacity-80 rounded-full hover:bg-opacity-100 transition-all"
                >
                  <Heart className="h-4 w-4 text-red-500 fill-current" />
                </button>
              </div>
              
              <div className="p-4">
                <a href={`/products/${item.product_id}`}>
                  <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2 hover:text-primary-600 transition-colors">
                    {item.name}
                  </h3>
                </a>
                
                <p className="text-sm text-gray-500 mb-2">{item.category_name}</p>
                
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xl font-bold text-gray-900">${item.price}</span>
                  <div className="text-sm text-gray-500">
                    {item.stock_quantity > 0 ? (
                      <span className="text-green-600">In Stock</span>
                    ) : (
                      <span className="text-red-600">Out of Stock</span>
                    )}
                  </div>
                </div>
                
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleAddToCart(item.product_id)}
                    disabled={item.stock_quantity === 0}
                    className="flex-1 bg-primary-600 text-white py-2 px-3 rounded-md hover:bg-primary-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                  >
                    <ShoppingCart className="h-4 w-4 mr-1" />
                    Add to Cart
                  </button>
                  <button
                    onClick={() => handleMoveToCart(item.id)}
                    disabled={item.stock_quantity === 0}
                    className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Move to Cart"
                  >
                    <ShoppingCart className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleRemoveFromWishlist(item.id)}
                    className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                    title="Remove from Wishlist"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Wishlist;
