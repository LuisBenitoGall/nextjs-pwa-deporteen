import React from 'react';

interface TitleH1Props extends React.HTMLAttributes<HTMLHeadingElement> {
  children: React.ReactNode;
}

export default function TitleH1({ children, className = '', ...rest }: TitleH1Props) {
  return (
    <h1
      className={`deporteen-title ${className}`.trim()}
      {...rest}
    >
      {children}
    </h1>
  );
}
