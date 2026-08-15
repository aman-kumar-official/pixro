"use client";

import React, { useState } from "react";
import UpiQrUpload from "./UpiQrUpload";

type Props = {
  initialQrCodeUrl?: string | null;
};

const UpiQrSettings = ({ initialQrCodeUrl }: Props) => {
  const [currentQrCodeUrl, setCurrentQrCodeUrl] = useState<string | null>(
    initialQrCodeUrl || null
  );

  const handleSuccess = (qrCodeUrl: string) => {
    setCurrentQrCodeUrl(qrCodeUrl);
  };

  const handleDelete = () => {
    setCurrentQrCodeUrl(null);
  };

  return (
    <UpiQrUpload
      currentQrCodeUrl={currentQrCodeUrl}
      onSuccess={handleSuccess}
      onDelete={handleDelete}
    />
  );
};

export default UpiQrSettings;