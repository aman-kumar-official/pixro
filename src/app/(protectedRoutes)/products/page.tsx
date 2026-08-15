"use client";

import React, { useState, useEffect } from "react";
import { Product } from "../../../../prisma/generated/client";
import ProductList from "@/components/ReusableComponent/Product/ProductList";
import { getUserProducts } from "@/action/product";

const ProductsPage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<{
    error?: string;
    code?: string;
  }>({});

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      setError({});
      
      const result = await getUserProducts();
      
      if (result.success && result.products) {
        setProducts(result.products);
      } else {
        setError({
          error: result.error || "Failed to load products",
          code: result.code,
        });
      }
    } catch (err) {
      console.error("Error fetching products:", err);
      setError({
        error: "Failed to load products",
        code: "UNKNOWN_ERROR",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleProductUpdate = () => {
    fetchProducts();
  };

  const handleRetry = () => {
    fetchProducts();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <ProductList
        products={products}
        onProductUpdate={handleProductUpdate}
        isLoading={isLoading}
        error={error}
        onRetry={handleRetry}
      />
    </div>
  );
};

export default ProductsPage;