import { createContext, useContext, type ReactNode } from "react";
import { THEMES, type BrandTheme } from "./themes";

const Context = createContext<BrandTheme>(THEMES.shooty);

export const ThemeProvider = ({ theme, children }: { theme: BrandTheme; children: ReactNode }) => <Context.Provider value={theme}>{children}</Context.Provider>;

export const useBrand = () => useContext(Context);

/** Menu text as the theme writes it. */
export const cased = (theme: BrandTheme, text: string) => (theme.upper ? text.toLocaleUpperCase() : text);
