import React, { useState, useEffect, useRef } from "react";

const INTERACTIVE_SELECTOR =
  "[data-tooltip], [title], [data-ads-title], [aria-label], button, input, select, textarea, th.cursor-pointer";

const getTooltipText = (el) => {
  if (!el || el.nodeType !== 1) return "";

  const explicit = el.getAttribute("data-tooltip");
  if (explicit && explicit.trim()) return explicit.trim();

  const nativeTitle = el.getAttribute("title") || el.getAttribute("data-ads-title");
  if (nativeTitle && nativeTitle.trim()) return nativeTitle.trim();

  const aria = el.getAttribute("aria-label");
  if (aria && aria.trim()) return aria.trim();

  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") {
    const placeholder = el.getAttribute("placeholder");
    if (placeholder && placeholder.trim()) return placeholder.trim();
    const type = el.getAttribute("type");
    if (type === "date") return "Select a date";
    if (type === "checkbox") return "Toggle selection";
  }

  if (tag === "SELECT") {
    const selectedOption = el.options?.[el.selectedIndex]?.text;
    if (selectedOption) return `Filter / select option (current: ${selectedOption})`;
  }

  if (tag === "TH" && el.classList.contains("cursor-pointer")) {
    const label = (el.textContent || "").replace(/[↕↑↓]/g, "").trim();
    if (label) return `Click to sort by ${label}`;
  }

  // Truncated text fallback
  if (el.scrollWidth > el.clientWidth + 2) {
    const text = (el.textContent || "").trim();
    if (text) return text;
  }

  return "";
};

const findTooltipTarget = (startNode) => {
  let node = startNode;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.nodeType === 1 && node.matches(INTERACTIVE_SELECTOR)) {
      const text = getTooltipText(node);
      if (text) return { element: node, text };
    }
    node = node.parentElement;
  }
  return null;
};

const GlobalTooltip = () => {
  const [tooltip, setTooltip] = useState(null); // { text, x, y, placement }
  const activeElRef = useRef(null);
  const timerRef = useRef(null);
  const tooltipRef = useRef(null);

  useEffect(() => {
    // Skip hover tooltips on touch-only devices (Android/iOS) so they never stick open after taps
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(hover: none)").matches
    ) {
      return undefined;
    }
    const restoreNativeTitle = (el) => {
      if (!el) return;
      const saved = el.getAttribute("data-ads-title");
      if (saved !== null) {
        el.setAttribute("title", saved);
        el.removeAttribute("data-ads-title");
      }
    };

    const hide = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (activeElRef.current) {
        restoreNativeTitle(activeElRef.current);
        activeElRef.current = null;
      }
      setTooltip(null);
    };

    const showForElement = (el, text, immediate = false) => {
      // Suppress ugly OS native tooltip by stashing title while hovered
      if (el.hasAttribute("title")) {
        el.setAttribute("data-ads-title", el.getAttribute("title") || "");
        el.removeAttribute("title");
      }

      const computeAndShow = () => {
        if (!document.body.contains(el)) {
          hide();
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;

        const centerX = rect.left + rect.width / 2;
        const spaceAbove = rect.top;
        const placement = spaceAbove >= 44 ? "top" : "bottom";
        const y = placement === "top" ? rect.top - 8 : rect.bottom + 8;

        setTooltip({ text, x: centerX, y, placement });
      };

      if (timerRef.current) clearTimeout(timerRef.current);
      if (immediate) {
        computeAndShow();
      } else {
        timerRef.current = setTimeout(computeAndShow, 260);
      }
    };

    const handleMouseOver = (e) => {
      const match = findTooltipTarget(e.target);
      if (!match) {
        if (activeElRef.current && !activeElRef.current.contains(e.target)) {
          hide();
        }
        return;
      }

      if (match.element === activeElRef.current) return;

      const wasVisible = Boolean(activeElRef.current);
      if (activeElRef.current) {
        restoreNativeTitle(activeElRef.current);
      }
      activeElRef.current = match.element;
      showForElement(match.element, match.text, wasVisible);
    };

    const handleMouseOut = (e) => {
      if (!activeElRef.current) return;
      if (e.relatedTarget && activeElRef.current.contains(e.relatedTarget)) {
        return;
      }
      hide();
    };

    const handleFocusIn = (e) => {
      const match = findTooltipTarget(e.target);
      if (!match) return;
      if (activeElRef.current && activeElRef.current !== match.element) {
        restoreNativeTitle(activeElRef.current);
      }
      activeElRef.current = match.element;
      showForElement(match.element, match.text, false);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") hide();
    };

    document.addEventListener("mouseover", handleMouseOver, true);
    document.addEventListener("mouseout", handleMouseOut, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", hide, true);
    document.addEventListener("mousedown", hide, true);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      hide();
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("focusout", hide, true);
      document.removeEventListener("mousedown", hide, true);
      document.removeEventListener("scroll", hide, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  // Clamp horizontal position once rendered so tooltips never clip off-screen
  useEffect(() => {
    if (!tooltip || !tooltipRef.current) return;
    const node = tooltipRef.current;
    const rect = node.getBoundingClientRect();
    const pad = 10;
    let clampedX = tooltip.x;
    if (rect.left < pad) {
      clampedX = tooltip.x + (pad - rect.left);
    } else if (rect.right > window.innerWidth - pad) {
      clampedX = tooltip.x - (rect.right - (window.innerWidth - pad));
    }
    if (Math.abs(clampedX - tooltip.x) > 1) {
      node.style.left = `${clampedX}px`;
    }
  }, [tooltip]);

  if (!tooltip) return null;

  return (
    <div
      ref={tooltipRef}
      role="tooltip"
      style={{
        position: "fixed",
        left: `${tooltip.x}px`,
        top: `${tooltip.y}px`,
        transform:
          tooltip.placement === "top"
            ? "translate(-50%, -100%)"
            : "translate(-50%, 0)",
        zIndex: 99999,
        pointerEvents: "none",
        maxWidth: "280px",
        padding: "5px 9px",
        borderRadius: "4px",
        backgroundColor: "#172B4D",
        color: "#FFFFFF",
        fontSize: "12px",
        fontWeight: 500,
        lineHeight: "16px",
        letterSpacing: "0.01em",
        boxShadow:
          "0 4px 12px rgba(9, 30, 66, 0.28), 0 0 1px rgba(9, 30, 66, 0.35)",
        whiteSpace: "normal",
        wordBreak: "break-word",
      }}
    >
      {tooltip.text}
    </div>
  );
};

export default GlobalTooltip;
