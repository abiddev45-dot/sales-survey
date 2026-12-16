'use client';

import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { useLogout } from '@/lib/auth-client';

export function LogoutButton() {
  const logout = useLogout();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void logout()}
      className="gap-2 rounded"
    >
      <LogOut className="h-4 w-4" />
      Logout
    </Button>
  );
}
