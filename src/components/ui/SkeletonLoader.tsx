import React from 'react';

interface SkeletonLoaderProps {
  className?: string;
  rows?: number;
  highlight?: boolean;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  className = '',
  rows = 4,
  highlight = true
}) => {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`h-16 rounded-lg bg-surface-raised border border-border animate-pulse ${
            highlight ? 'bg-gradient-to-r from-surface-raised via-brand/10 to-surface-raised' : ''
          }`}
        />
      ))}
    </div>
  );
};

interface SkeletonCardProps {
  className?: string;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ className = '' }) => {
  return (
    <div className={`bg-surface rounded-xl border border-border p-6 animate-pulse ${className}`}>
      <div className="h-4 w-3/4 bg-surface-raised rounded mb-4" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 bg-surface-raised rounded-lg" />
        ))}
      </div>
      <div className="mt-4 h-32 bg-surface-raised rounded-lg" />
    </div>
  );
};

export default SkeletonLoader;
