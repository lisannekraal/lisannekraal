import contact from '../data/contact.json';

export const emailAddress = () => `${contact.email.user}@${contact.email.domain}`;
