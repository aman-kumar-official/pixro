"use client";

import React, { useState } from "react";
import { Product } from "../../../../prisma/generated/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createProduct, updateProduct } from "@/action/product";
import { toast } from "sonner";
import { 
  validateProduct, 
  validateProductName,
  validateProductPrice,
  validateProductDescription,
  validateProductCurrency,
  formatValidationErrors, 
  VALIDATION_RULES 
} from "@/lib/validations/product";
import ProductErrorDisplay from "./ProductErrorDisplay";

type Props = {
  product?: Product;
  onSuccess: () => void;
  onCancel: () => void;
};

const ProductForm = ({ product, onSuccess, onCancel }: Props) => {
  const [formData, setFormData] = useState({
    name: product?.name || "",
    description: product?.description || "",
    price: product?.price ? Number(product.price) : 0,
    currency: product?.currency || "INR",
    isActive: product?.isActive ?? true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<{
    error?: string;
    code?: string;
    field?: string;
  }>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validateForm = () => {
    const validation = validateProduct(formData);
    const formattedErrors = formatValidationErrors(validation.errors);
    
    setErrors(formattedErrors);
    return validation.isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      let result;
      
      if (product) {
        // Update existing product
        result = await updateProduct(product.id, formData);
      } else {
        // Create new product
        result = await createProduct(formData);
      }

      if (result.success) {
        toast.success(
          product ? "Product updated successfully" : "Product created successfully"
        );
        onSuccess();
      } else {
        // Handle validation errors
        if (result.validationErrors) {
          setErrors(result.validationErrors);
          toast.error("Please fix the validation errors");
        } else {
          // Handle server errors
          setServerError({
            error: result.error,
            code: result.code,
            field: result.field,
          });
          toast.error(result.error || "Failed to save product");
        }
      }
    } catch (error) {
      toast.error("Failed to save product");
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateField = (field: string, value: any) => {
    let fieldErrors: string[] = [];
    
    switch (field) {
      case 'name':
        fieldErrors = validateProductName(value).map(e => e.message);
        break;
      case 'description':
        fieldErrors = validateProductDescription(value).map(e => e.message);
        break;
      case 'price':
        fieldErrors = validateProductPrice(value).map(e => e.message);
        break;
      case 'currency':
        fieldErrors = validateProductCurrency(value).map(e => e.message);
        break;
    }
    
    return fieldErrors[0] || '';
  };

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Mark field as touched
    setTouched(prev => ({ ...prev, [field]: true }));
    
    // Real-time validation for touched fields
    if (touched[field] || errors[field]) {
      const fieldError = validateField(field, value);
      setErrors(prev => ({ ...prev, [field]: fieldError }));
    }
    
    // Clear server error when user starts typing
    if (serverError.error) {
      setServerError({});
    }
  };

  const handleBlur = (field: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const fieldError = validateField(field, formData[field as keyof typeof formData]);
    setErrors(prev => ({ ...prev, [field]: fieldError }));
  };

  return (
    <div className="space-y-4">
      {/* Server Error Display */}
      {serverError.error && (
        <ProductErrorDisplay
          error={serverError.error}
          code={serverError.code}
          field={serverError.field}
        />
      )}
      
      <form onSubmit={handleSubmit} className="space-y-4">
      {/* Product Name */}
      <div className="space-y-2">
        <Label htmlFor="name">
          Product Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          value={formData.name}
          onChange={(e) => handleInputChange("name", e.target.value)}
          onBlur={() => handleBlur("name")}
          placeholder="Enter product name"
          maxLength={VALIDATION_RULES.NAME.MAX_LENGTH}
          className={errors.name ? "border-destructive" : ""}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
        <div className="flex justify-between items-center">
          {errors.name ? (
            <p id="name-error" className="text-sm text-destructive" role="alert">
              {errors.name}
            </p>
          ) : (
            <div />
          )}
          <p className="text-xs text-muted-foreground">
            {formData.name.length}/{VALIDATION_RULES.NAME.MAX_LENGTH}
          </p>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => handleInputChange("description", e.target.value)}
          onBlur={() => handleBlur("description")}
          placeholder="Enter product description (optional)"
          maxLength={VALIDATION_RULES.DESCRIPTION.MAX_LENGTH}
          rows={3}
          className={errors.description ? "border-destructive" : ""}
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? "description-error" : undefined}
        />
        <div className="flex justify-between items-center">
          {errors.description ? (
            <p id="description-error" className="text-sm text-destructive" role="alert">
              {errors.description}
            </p>
          ) : (
            <div />
          )}
          <p className="text-xs text-muted-foreground">
            {formData.description.length}/{VALIDATION_RULES.DESCRIPTION.MAX_LENGTH}
          </p>
        </div>
      </div>

      {/* Price and Currency */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">
            Price <span className="text-destructive">*</span>
          </Label>
          <Input
            id="price"
            type="number"
            min={VALIDATION_RULES.PRICE.MIN_VALUE}
            max={VALIDATION_RULES.PRICE.MAX_VALUE}
            step="0.01"
            value={formData.price}
            onChange={(e) => handleInputChange("price", parseFloat(e.target.value) || 0)}
            onBlur={() => handleBlur("price")}
            placeholder="0.00"
            className={errors.price ? "border-destructive" : ""}
            aria-invalid={!!errors.price}
            aria-describedby={errors.price ? "price-error" : undefined}
          />
          {errors.price && (
            <p id="price-error" className="text-sm text-destructive" role="alert">
              {errors.price}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="currency">Currency</Label>
          <Select
            value={formData.currency}
            onValueChange={(value) => handleInputChange("currency", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select currency" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="INR">INR (₹)</SelectItem>
              <SelectItem value="USD">USD ($)</SelectItem>
              <SelectItem value="EUR">EUR (€)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active Status */}
      <div className="flex items-center space-x-2">
        <Switch
          id="isActive"
          checked={formData.isActive}
          onCheckedChange={(checked) => handleInputChange("isActive", checked)}
        />
        <Label htmlFor="isActive">Active (available for selection)</Label>
      </div>

      {/* Form Actions */}
      <div className="flex justify-end space-x-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? product
              ? "Updating..."
              : "Creating..."
            : product
            ? "Update Product"
            : "Create Product"}
        </Button>
      </div>
      </form>
    </div>
  );
};

export default ProductForm;