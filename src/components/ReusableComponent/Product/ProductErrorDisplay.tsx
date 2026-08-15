"use client";

import React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Info, XCircle } from "lucide-react";
import { PRODUCT_ERROR_CODES } from "@/lib/errors/product";

interface ProductErrorDisplayProps {
  error?: string;
  code?: string;
  field?: string;
  className?: string;
}

const ProductErrorDisplay = ({ error, code, field, className }: ProductErrorDisplayProps) => {
  if (!error) return null;

  const getErrorIcon = () => {
    switch (code) {
      case PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED:
        return <AlertTriangle className="h-4 w-4" />;
      case PRODUCT_ERROR_CODES.PRODUCT_IN_USE:
        return <Info className="h-4 w-4" />;
      default:
        return <XCircle className="h-4 w-4" />;
    }
  };

  const getErrorVariant = () => {
    switch (code) {
      case PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED:
        return "default";
      case PRODUCT_ERROR_CODES.PRODUCT_IN_USE:
        return "default";
      case PRODUCT_ERROR_CODES.UNAUTHORIZED:
        return "destructive";
      default:
        return "destructive";
    }
  };

  const getErrorTitle = () => {
    switch (code) {
      case PRODUCT_ERROR_CODES.UNAUTHORIZED:
        return "Authentication Required";
      case PRODUCT_ERROR_CODES.PRODUCT_NOT_FOUND:
        return "Product Not Found";
      case PRODUCT_ERROR_CODES.PRODUCT_IN_USE:
        return "Product In Use";
      case PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT:
        return "Duplicate Product Name";
      case PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED:
        return "Too Many Requests";
      case PRODUCT_ERROR_CODES.DATABASE_ERROR:
        return "Database Error";
      default:
        return "Error";
    }
  };

  const getHelpText = () => {
    switch (code) {
      case PRODUCT_ERROR_CODES.PRODUCT_IN_USE:
        return "Remove the product from all active webinars before deleting it.";
      case PRODUCT_ERROR_CODES.DUPLICATE_PRODUCT:
        return "Please choose a different name for your product.";
      case PRODUCT_ERROR_CODES.RATE_LIMIT_EXCEEDED:
        return "You've made too many requests. Please wait a moment before trying again.";
      case PRODUCT_ERROR_CODES.UNAUTHORIZED:
        return "Please log in to continue.";
      default:
        return null;
    }
  };

  const helpText = getHelpText();

  return (
    <Alert variant={getErrorVariant() as any} className={className}>
      {getErrorIcon()}
      <AlertDescription>
        <div className="space-y-1">
          <p className="font-medium">{getErrorTitle()}</p>
          <p>{error}</p>
          {helpText && (
            <p className="text-sm opacity-80">{helpText}</p>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
};

export default ProductErrorDisplay;