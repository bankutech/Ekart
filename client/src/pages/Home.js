import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import axios from 'axios';
import { 
  ShoppingCart, 
  Heart, 
  Star, 
  ArrowRight,
  Smartphone,
  Laptop,
  Tablet,
  Headphones,
  Camera,
  Gamepad2,
  Home as HomeIcon,
  Package
} from 'lucide-react';

const HomePage = () => {
  const [currentSlide, setCurrentSlide] = useState(0);

  // Fetch featured products
  const { data: featuredProducts, isLoading: featuredLoading } = useQuery(
    'featuredProducts',
    async () => {
      const response = await axios.get('/api/products/featured/all');
      return response.data.products;
    }
  );

  // Fetch categories
  const { data: categories, isLoading: categoriesLoading } = useQuery(
    'categories',
    async () => {
      const response = await axios.get('/api/categories');
      return response.data.categories;
    }
  );

  const slides = [
    {
      title: "Latest Smartphones",
      subtitle: "Up to 30% off on new arrivals",
      image: "/api/placeholder/1200/400",
      cta: "Shop Now",
      link: "/products?category=1"
    },
    {
      title: "Gaming Laptops",
      subtitle: "High-performance machines for gamers",
      image: "/api/placeholder/1200/400",
      cta: "Explore",
      link: "/products?category=2"
    },
    {
      title: "Audio Excellence",
      subtitle: "Premium headphones and speakers",
      image: "/api/placeholder/1200/400",
      cta: "Listen Now",
      link: "/products?category=4"
    }
  ];

  const categoryIcons = {
    'Smartphones': Smartphone,
    'Laptops': Laptop,
    'Tablets': Tablet,
    'Audio': Headphones,
    'Cameras': Camera,
    'Gaming': Gamepad2,
    'Smart Home': HomeIcon,
    'Accessories': Package
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const handleSlideChange = (index) => {
    setCurrentSlide(index);
  };

  if (featuredLoading || categoriesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {/* Hero Slider */}
      <div className="relative h-96 md:h-[500px] overflow-hidden">
        {slides.map((slide, index) => (
          <div
            key={index}
            className={`absolute inset-0 transition-opacity duration-1000 ${
              index === currentSlide ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="relative h-full bg-gradient-to-r from-primary-600 to-primary-800">
              <div className="absolute inset-0 bg-black bg-opacity-40"></div>
              <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center">
                <div className="text-white max-w-lg">
                  <h1 className="text-4xl md:text-6xl font-bold mb-4">{slide.title}</h1>
                  <p className="text-xl mb-8">{slide.subtitle}</p>
                  <Link
                    to={slide.link}
                    className="inline-flex items-center bg-white text-primary-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
                  >
                    {slide.cta}
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ))}
        
        {/* Slider Indicators */}
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
          {slides.map((_, index) => (
            <button
              key={index}
              onClick={() => handleSlideChange(index)}
              className={`w-3 h-3 rounded-full transition-colors ${
                index === currentSlide ? 'bg-white' : 'bg-white bg-opacity-50'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-white mb-8">Shop by Category</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {categories?.slice(0, 8).map((category) => {
            const IconComponent = categoryIcons[category.name] || Package;
            return (
              <Link
                key={category.id}
                to={`/products?category=${category.id}`}
                className="group bg-[#1a1a1a] border border-[#333] p-6 rounded-lg hover:border-primary-500 hover:-translate-y-1 transition-all duration-300 text-center"
              >
                <div className="flex justify-center mb-4">
                  <IconComponent className="h-8 w-8 text-primary-500" />
                </div>
                <h3 className="font-semibold text-white">{category.name || 'Unknown Category'}</h3>
                <p className="text-sm text-gray-400 mt-1">{category.product_count || 0} items</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold text-white">Featured Products</h2>
          <Link
            to="/products?featured=true"
            className="text-primary-500 hover:text-primary-400 font-medium flex items-center"
          >
            View All
            <ArrowRight className="ml-1 h-4 w-4" />
          </Link>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuredProducts?.map((product) => (
            <div key={product.id} className="product-card bg-[#1a1a1a] border border-[#333] rounded-lg shadow-md overflow-hidden">
              <Link to={`/products/${product.id}`}>
                <div className="image-zoom h-48 bg-black flex items-center justify-center p-2">
                  {product.primary_image ? (
                    <img
                      src={product.primary_image}
                      alt={product.name}
                      className="h-full w-full object-contain mix-blend-lighten"
                    />
                  ) : (
                    <div className="text-gray-500">
                      <Package className="h-16 w-16" />
                    </div>
                  )}
                </div>
              </Link>
              
              <div className="p-4">
                <Link to={`/products/${product.id}`}>
                  <h3 className="font-semibold text-white mb-2 line-clamp-2 hover:text-primary-500 transition-colors">
                    {product.name}
                  </h3>
                </Link>
                
                <p className="text-sm text-gray-400 mb-2">{product.category_name || 'Electronics'}</p>
                
                <div className="flex items-center mb-3">
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < 4 ? 'text-primary-500 fill-current' : 'text-gray-600'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-gray-400 ml-2">(4.0)</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-xl font-bold text-white">${product.price}</span>
                  <div className="flex space-x-2">
                    <button className="p-2 text-gray-400 hover:text-red-500 transition-colors">
                      <Heart className="h-5 w-5" />
                    </button>
                    <button className="p-2 bg-primary-500 text-black rounded hover:bg-primary-600 transition-colors">
                      <ShoppingCart className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-[#121212] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-white mb-4">The Croma Promise</h2>
            <p className="text-lg text-gray-400">Unmatched quality and service for electronics</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-primary-500/10 rounded-full">
                  <Package className="h-8 w-8 text-primary-500" />
                </div>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Free Express Shipping</h3>
              <p className="text-gray-400">Same day delivery on selected items</p>
            </div>
            
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-primary-500/10 rounded-full">
                  <Star className="h-8 w-8 text-primary-500" />
                </div>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Authentic Products</h3>
              <p className="text-gray-400">100% genuine products with brand warranty</p>
            </div>
            
            <div className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-primary-500/10 rounded-full">
                  <Headphones className="h-8 w-8 text-primary-500" />
                </div>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">24/7 Customer Care</h3>
              <p className="text-gray-400">Dedicated support team always ready to help</p>
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="bg-[#1a1a1a] border-t border-[#333] py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">Never Miss A Deal</h2>
          <p className="text-xl text-gray-400 mb-8">Subscribe to get the latest tech news and exclusive offers</p>
          <div className="flex flex-col sm:flex-row max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your email address"
              className="flex-1 px-4 py-3 bg-[#121212] border border-[#333] text-white rounded-l-lg focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
            />
            <button className="bg-primary-500 text-black font-semibold px-6 py-3 rounded-r-lg hover:bg-primary-600 transition-colors">
              Subscribe
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
