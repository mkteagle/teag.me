"use client";
import AndroidComposer from "./android-composer";
import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import QRCodesTable from "@/components/qr-codes/table";
import { DeleteDialog } from "@/components/delete-dialog";
import { ExtendedQRCode } from "@/components/qr-codes/types";

interface Scan {
  id: string;
  timestamp: string;
  country?: string;
  city?: string;
  region?: string;
}

interface QRCode {
  id: string;
  redirectUrl: string;
  base64: string;
  createdAt: string;
  userId: string;
  user: {
    name: string;
    email: string;
  };
  scans: Scan[];
}

export default function AdminPage() {
  const [qrCodes, setQRCodes] = useState<ExtendedQRCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [qrToDelete, setQrToDelete] = useState<ExtendedQRCode | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const fetchQRCodes = async () => {
      try {
        setError(null);
        const response = await fetch("/api/admin/qr-codes");

        if (response.status === 403) {
          setError("You do not have permission to access the admin panel");
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to fetch QR codes");
        }

        const data = await response.json();
        setQRCodes(data.qrCodes || data); // Handle both old and new API response formats
      } catch (error) {
        console.error(error);
        setError("Failed to load QR codes");
      } finally {
        setLoading(false);
      }
    };

    fetchQRCodes();
  }, []);

  const handleDeleteClick = (qr: ExtendedQRCode) => {
    setQrToDelete(qr);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!qrToDelete) return;

    try {
      const response = await fetch(`/api/qr-code/${qrToDelete.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete QR code");
      }

      setQRCodes((prev) => prev.filter((qr) => qr.id !== qrToDelete.id));
      toast({
        title: "Success",
        description: "QR code deleted successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete QR code",
        variant: "destructive",
      });
    }
  };

  if (error) {
    return (
      <div className="container mx-auto p-8">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-destructive py-8">{error}</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="mb-6 text-3xl font-bold">Admin dashboard</h1>
      <AndroidComposer />
      <a className="underline" href="/api/admin/testers">Download Android tester emails</a>
      <form method="post" action="/api/admin/testers" className="my-5 grid gap-3">
        <label>Confirmed Android tester
          <input type="email" name="email" required placeholder="Google Play email" className="ml-3 rounded border p-2" />
        </label>
        <label><input type="checkbox" required name="confirmed" /> I checked that this person joined the test.</label>
        <button className="w-fit rounded bg-primary px-4 py-2 text-primary-foreground">Grant six months of Pro</button>
      </form>
      <Card className="hover-lift glassmorphism">
        <CardHeader>
          <CardTitle>All QR codes</CardTitle>
        </CardHeader>
        <CardContent>
          <QRCodesTable
            qrCodes={qrCodes}
            isLoading={loading}
            isAdmin={true}
            onDelete={handleDeleteClick}
            showUserInfo={true}
          />
        </CardContent>
      </Card>

      <DeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDelete}
        itemName={qrToDelete ? new URL(qrToDelete.redirectUrl).hostname : ""}
      />
    </div>
  );
}
