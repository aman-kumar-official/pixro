"use client";

import React, { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { uploadQrCode, deleteQrCode } from "@/action/upi-qr";
import { toast } from "sonner";
import { 
  validateUpiQrFile, 
  formatValidationErrors, 
  VALIDATION_RULES 
} from "@/lib/validations/upi-qr";
import { Upload, X, Image as ImageIcon, Trash2 } from "lucide-react";

type Props = {
  currentQrCodeUrl?: string | null;
  onSuccess: (qrCodeUrl: string) => void;
  onDelete: () => void;
};

const UpiQrUpload = ({ currentQrCodeUrl, onSuccess, onDelete }: Props) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string>("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const clearErrors = () => {
    setErrors({});
    setServerError("");
  };

  const validateFile = (file: File) => {
    const validation = validateUpiQrFile(file);
    if (!validation.isValid) {
      const formattedErrors = formatValidationErrors(validation.errors);
      setErrors(formattedErrors);
      return false;
    }
    clearErrors();
    return true;
  };

  const handleFileSelect = useCallback((file: File) => {
    if (!validateFile(file)) {
      return;
    }

    setSelectedFile(file);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a file first");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('qrCode', selectedFile);
      
      const result = await uploadQrCode(formData);
      
      if (result.success && result.qrCodeUrl) {
        toast.success("QR code uploaded successfully");
        onSuccess(result.qrCodeUrl);
        setSelectedFile(null);
        setPreview(null);
        clearErrors();
      } else {
        if (result.validationErrors) {
          setErrors(result.validationErrors);
          toast.error("Please fix the validation errors");
        } else {
          setServerError(result.error || "Failed to upload QR code");
          toast.error(result.error || "Failed to upload QR code");
        }
      }
    } catch (error) {
      setServerError("Failed to upload QR code");
      toast.error("Failed to upload QR code");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!currentQrCodeUrl) return;

    setIsDeleting(true);
    try {
      const result = await deleteQrCode();
      
      if (result.success) {
        toast.success("QR code deleted successfully");
        onDelete();
        clearErrors();
      } else {
        setServerError(result.error || "Failed to delete QR code");
        toast.error(result.error || "Failed to delete QR code");
      }
    } catch (error) {
      setServerError("Failed to delete QR code");
      toast.error("Failed to delete QR code");
    } finally {
      setIsDeleting(false);
    }
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setPreview(null);
    clearErrors();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5" />
          UPI QR Code
        </CardTitle>
        <CardDescription>
          Upload your UPI QR code image for payment collection. Supported formats: PNG, JPG, JPEG (max 5MB)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Server Error Display */}
        {serverError && (
          <Alert variant="destructive">
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        {/* Current QR Code Display */}
        {currentQrCodeUrl && !preview && (
          <div className="space-y-3">
            <Label>Current QR Code</Label>
            <div className="relative inline-block">
              <img
                src={currentQrCodeUrl}
                alt="Current UPI QR Code"
                className="w-48 h-48 object-contain border rounded-lg bg-white"
              />
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="absolute -top-2 -right-2"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Click the trash icon to delete, or upload a new image to replace it.
            </p>
          </div>
        )}

        {/* File Upload Area */}
        <div className="space-y-3">
          <Label>
            {currentQrCodeUrl ? "Replace QR Code" : "Upload QR Code"}
            <span className="text-destructive"> *</span>
          </Label>
          
          {/* Drag and Drop Area */}
          <div
            className={`
              border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
              ${isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'}
              ${errors.file ? 'border-destructive' : ''}
            `}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={openFileDialog}
          >
            {preview ? (
              <div className="space-y-3">
                <img
                  src={preview}
                  alt="QR Code Preview"
                  className="w-48 h-48 object-contain mx-auto border rounded-lg bg-white"
                />
                <div className="flex items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelection();
                    }}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Remove
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUpload();
                    }}
                    disabled={isUploading}
                  >
                    {isUploading ? "Uploading..." : "Upload"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">
                    Drop your QR code image here, or click to browse
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PNG, JPG, JPEG up to {VALIDATION_RULES.FILE.MAX_SIZE / (1024 * 1024)}MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept={VALIDATION_RULES.FILE.ALLOWED_TYPES.join(',')}
            onChange={handleFileInputChange}
            className="hidden"
          />

          {/* Validation Errors */}
          {errors.file && (
            <p className="text-sm text-destructive" role="alert">
              {errors.file}
            </p>
          )}
        </div>

        {/* Upload Instructions */}
        <div className="bg-muted/50 p-4 rounded-lg">
          <h4 className="text-sm font-medium mb-2">Instructions:</h4>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Upload a clear image of your UPI QR code</li>
            <li>• Ensure the QR code is fully visible and not cropped</li>
            <li>• Use a high-quality image for better scanning</li>
            <li>• This QR code will be shown to attendees for payment</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
};

export default UpiQrUpload;