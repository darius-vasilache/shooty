declare module "*.css";
declare module "@fontsource-variable/inter";
/** Vite: a module bundled as a worker, imported as its URL. */
declare module "*?worker&url" {
  const url: string;
  export default url;
}
