import React, { useLayoutEffect, useRef } from 'react';

const NATIVE = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

interface GrowTextProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  value: string;
  onText: (text: string) => void;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}

/** One line of text that wraps and grows instead of hiding its end. Never holds a line break. */
export const GrowText: React.FC<GrowTextProps> = ({ value, onText, inputRef, onKeyDown, className = '', ...rest }) => {
  const own = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    if (NATIVE || !own.current) return;
    own.current.style.height = 'auto';
    own.current.style.height = `${own.current.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      rows={1}
      value={value}
      ref={(el) => {
        own.current = el;
        inputRef?.(el);
      }}
      onChange={(e) => onText(e.target.value.replace(/\s*[\r\n]+\s*/g, ' '))}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.preventDefault();
      }}
      className={`field-bare ${className}`}
      {...rest}
    />
  );
};

/** True when an arrow key should leave the field: always on one line, at the edge on several. */
export function leavesField(el: HTMLTextAreaElement, key: string): boolean {
  if (el.scrollHeight < 64) return true;
  return key === 'ArrowUp' ? el.selectionEnd === 0 : el.selectionStart === el.value.length;
}
