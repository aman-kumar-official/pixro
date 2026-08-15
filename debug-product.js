// Simple Node.js script to test product creation
const { createProduct } = require('./src/action/product.ts');

async function testProductCreation() {
  const testProduct = {
    name: "Test Product",
    description: "Test Description", 
    price: 99.99,
    currency: "INR",
    isActive: true
  };

  try {
    console.log("Testing product creation...");
    const result = await createProduct(testProduct);
    console.log("Result:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Error:", error.message);
    console.error("Stack:", error.stack);
  }
}

testProductCreation();