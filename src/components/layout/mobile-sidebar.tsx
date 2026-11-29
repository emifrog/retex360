'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  Star,
  CheckCircle,
  Settings,
  Search,
  Info,
  Users,
  Mail,
  Menu,
  Crown,
  Building2,
} from 'lucide-react';
import { SidebarAiInsight } from './sidebar-ai-insight';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { LEGAL_LINKS } from '@/lib/legal';
import { ACCESSIBILITY_STATEMENT, conformityLabel } from '@/lib/accessibility-statement';

const navigation = [
  { name: 'Tableau de bord', href: '/', icon: LayoutDashboard },
  { name: 'Recherche', href: '/search', icon: Search },
  { name: 'Liste REX', href: '/rex', icon: FileText },
  { name: 'Nouveau REX', href: '/rex/new', icon: PlusCircle },
  { name: 'Favoris', href: '/favorites', icon: Star },
];

const adminNavigation = [
  { name: 'Validation', href: '/admin/validation', icon: CheckCircle, badge: true },
  { name: 'Utilisateurs', href: '/admin/users', icon: Users },
  { name: 'Invitations', href: '/admin/invitations', icon: Mail },
  { name: 'Paramètres', href: '/settings', icon: Settings },
];

const superAdminNavigation = [
  { name: "Vue d'ensemble", href: '/super-admin', icon: Crown },
  { name: 'SDIS clients', href: '/super-admin/sdis', icon: Building2 },
];

const bottomNavigation = [
  { name: 'À propos', href: '/about', icon: Info },
  // La mention d'état que le RGAA demande d'afficher, tirée de la déclaration.
  { name: conformityLabel(ACCESSIBILITY_STATEMENT.status), href: '/accessibilite', icon: Info },
];

interface MobileSidebarProps {
  pendingCount?: number;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  canWrite?: boolean;
}

export function MobileSidebar({
  pendingCount = 0,
  isAdmin = false,
  isSuperAdmin = false,
  canWrite = true,
}: MobileSidebarProps) {
  const pathname = usePathname();
  const visibleNavigation = canWrite ? navigation : navigation.filter((i) => i.href !== '/rex/new');
  const [isOpen, setIsOpen] = useState(false);
  const prevPathnameRef = useRef(pathname);

  // Close sidebar on route change
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      // Use requestAnimationFrame to avoid synchronous setState in effect
      requestAnimationFrame(() => {
        setIsOpen(false);
      });
    }
  }, [pathname]);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Ouvrir le menu">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[85vw] max-w-72 p-0 bg-sidebar border-sidebar-border">
        <SheetTitle className="sr-only">Menu de navigation</SheetTitle>

        {/* Logo */}
        <div className="p-5 border-b border-sidebar-border">
          <Link href="/" className="flex items-center gap-3" onClick={() => setIsOpen(false)}>
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-red-900 rounded-lg flex items-center justify-center shadow-lg shadow-primary/30 border border-white/10 shrink-0">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="2"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold bg-gradient-to-r from-foreground to-primary bg-clip-text text-transparent tracking-wider">
                RETEX360
              </h1>
              <p className="text-xs text-muted-foreground tracking-widest uppercase">Plateforme</p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNavigation.map((item) => {
            const isActive =
              pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all',
                  isActive
                    ? 'bg-sidebar-accent border border-primary/40 text-sidebar-accent-foreground'
                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground border border-transparent'
                )}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                {item.name}
              </Link>
            );
          })}

          {/* Admin section */}
          {isAdmin && (
            <>
              <div className="pt-4 pb-2">
                <p className="px-4 text-xs text-muted-foreground uppercase tracking-wider">
                  Administration
                </p>
              </div>
              {adminNavigation.map((item) => {
                const isActive = pathname === item.href;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all',
                      isActive
                        ? 'bg-sidebar-accent border border-primary/40 text-sidebar-accent-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground border border-transparent'
                    )}
                  >
                    <item.icon className="w-5 h-5 shrink-0" />
                    {item.name}
                    {item.badge && pendingCount > 0 && (
                      <span className="ml-auto bg-orange-500/20 text-orange-800 dark:text-orange-400 text-xs px-2 py-0.5 rounded-full border border-orange-500/30">
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </>
          )}

          {/* Super-admin section */}
          {isSuperAdmin && (
            <>
              <div className="pt-4 pb-2">
                <p className="px-4 text-xs text-muted-foreground uppercase tracking-wider">
                  Super-admin
                </p>
              </div>
              {superAdminNavigation.map((item) => {
                const isActive =
                  item.href === '/super-admin'
                    ? pathname === '/super-admin'
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all',
                      isActive
                        ? 'bg-sidebar-accent border border-primary/40 text-sidebar-accent-foreground'
                        : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground border border-transparent'
                    )}
                  >
                    <item.icon className="w-5 h-5 shrink-0" />
                    {item.name}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        {/* AI Insight Card */}
        <SidebarAiInsight collapsed={false} />

        {/* Bottom Navigation */}
        <div className="border-t border-border p-3 space-y-1">
          {bottomNavigation.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg transition-colors',
                  isActive
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="text-sm">{item.name}</span>
              </Link>
            );
          })}
          {/* Legal links */}
          <div className="pt-2 px-3 space-y-0.5">
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground/60">
              <a
                href={LEGAL_LINKS.mentionsLegales}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-muted-foreground transition-colors"
              >
                Mentions légales
              </a>
              <span>·</span>
              <a
                href={LEGAL_LINKS.cgu}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-muted-foreground transition-colors"
              >
                CGU
              </a>
              <span>·</span>
              <a
                href={LEGAL_LINKS.confidentialite}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-muted-foreground transition-colors"
              >
                Confidentialité
              </a>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
