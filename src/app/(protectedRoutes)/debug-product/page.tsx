"use client";

import React, { useState } from "react";
import { createProduct } from "@/action/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const DebugProductPage = () => {
  const [isCreating, setIsCreating] = useState(false);
  const [result, setResult] = useState<any>(null);

  const testProductCreation = async () => {
    setIsCreating(true);
    setResult(null);
    
    const testProduct = {
      name: `Test Product ${Date.now()}`,
      description: "Test Description",
      price: 99.99,
      currency: "INR",
      isActive: true
    };

    try {
      console.log("Creating product with data:", testProduct);
      const result = await createProduct(testProduct);
      console.log("Product creation result:", result);
      setResult(result);
      
      if (result.success) {
        toast.success("Product created successfully!");
      } else {
        toast.error(`Failed: ${result.error}`);
      }
    } catch (error) {
      console.error("Error creating product:", error);
      setResult({ error: error.message, stack: error.stack });
      toast.error("Error occurred while creating product");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Debug Product Creation</h1>
      
      <div className="space-y-4">
        <Button 
          onClick={testProductCreation} 
          disabled={isCreating}
          className="w-full"
        >
          {isCreating ? "Creating Product..." : "Test Product Creation"}
        </Button>
        
        {result && (
          <div className="bg-muted p-4 rounded-lg">
            <h3 className="font-semibold mb-2">Result:</h3>
            <pre className="text-sm overflow-auto">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>
        )}
      </div>
      
      <div className="mt-8">
        <h3 className="font-semibold mb-2">Instructions:</h3>
        <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
          <li>Click the button above to test product creation</li>
          <li>Check the browser console for detailed logs</li>
          <li>Check the result displayed below</li>
          <li>If successful, the product should appear in the products page</li>
        </ol>
      </div>
    </div>
  );
};

export default DebugProductPage;