import { createContext, useContext } from "react";

/** Whether an item is shown in the peek, beside its view, and not on its own page. */
export const PeekContext = createContext(false);

export const useIsPeek = () => useContext(PeekContext);
