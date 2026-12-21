import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex items-center text-xs text-slate-500">
      <Link to="/" className="flex items-center hover:text-slate-800" aria-label="Dashboard">
        <Home className="h-3.5 w-3.5" />
      </Link>
      {items.map((item, idx) => (
        <span key={idx} className="flex items-center">
          <ChevronRight className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
          {item.to ? (
            <Link to={item.to} className="hover:text-slate-800">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-slate-800">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
