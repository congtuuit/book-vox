'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Library, PlusCircle, User } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/library', label: 'Library', icon: Library },
  { href: '/scan', label: 'Create', icon: PlusCircle },
  { href: '/settings', label: 'Profile', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

  // Hide bottom navigation on the e-reader and audio player pages for a distraction-free experience
  if (pathname.includes('/read') || pathname.startsWith('/player')) {
    return null;
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-around px-4">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          const isCreate = item.label === 'Create';

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 px-3 py-2 text-xs transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                isCreate && 'text-primary'
              )}
            >
              <Icon
                className={cn(
                  'h-5 w-5',
                  isCreate && 'h-7 w-7'
                )}
                strokeWidth={isActive ? 2.5 : 2}
              />
              <span className={cn('font-medium', isActive && 'font-semibold')}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
