'use client';

import * as React from 'react';

type SubmitProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    text: string; // Text when idle
    loadingText?: string; // Text when loading
    loading?: boolean; // Loading state
    onClick?: React.MouseEventHandler<HTMLButtonElement>; // Optional click handler
};

export default function Submit({
    text,
    loadingText = 'Procesando…',
    loading = false,
    className,
    disabled,
    type = 'submit',
    onClick,
    ...rest
}: SubmitProps) {
    const base =
    'deporteen-submit w-full bg-green-800 text-white font-bold py-3 hover:bg-green-950 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800 disabled:opacity-60';

    return (
        <button
        type={type}
        disabled={loading || disabled}
        className={`${base}${className ? ` ${className}` : ''}`}
        onClick={onClick}
        {...rest}
        >
            {loading ? loadingText : text}
        </button>
    );
}
