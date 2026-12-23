const headContent = (selector) => document.head.querySelector(selector)?.content

export const CONTACT_EMAIL = headContent('meta[name="contact-email"]')
export const SITE_URL = headContent('meta[property="og:url"]')?.replace(/\/$/, '')
