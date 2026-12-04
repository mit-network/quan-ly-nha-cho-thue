/// <reference types="vite/client" />

declare module '*.gs?raw' {
  const src: string;
  export default src;
}
