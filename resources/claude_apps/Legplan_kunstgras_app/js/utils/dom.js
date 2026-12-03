/**
 * Small DOM helpers.
 * @module utils/dom
 */

/** Shorthand for document.getElementById. */
export const $ = id => document.getElementById(id);

/**
 * Creates an element. Text is set via textContent (never innerHTML) so user input is safe.
 * @param {string} tag
 * @param {string} [cls]  class name(s)
 * @param {string|number} [text]
 * @returns {HTMLElement}
 */
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/** Reads a CSS custom property from :root (e.g. '--brand'), so canvas colours follow the theme. */
export const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
