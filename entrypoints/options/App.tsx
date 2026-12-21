import { useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router";

import { useSettingsHydrated } from "@/utils/useSettingsHydrated";

import { Drawer } from "./Drawer";
import { AboutPage } from "./pages/AboutPage";
import { BlocklistPage } from "./pages/BlocklistPage";
import { DisplayPage } from "./pages/DisplayPage";
import { ExperimentalPage } from "./pages/ExperimentalPage";

function App() {
    const hydrated = useSettingsHydrated();
    const [collapsed, setCollapsed] = useState(false);

    if (!hydrated) {
        return null;
    }

    return (
        <HashRouter>
            <div className="flex h-screen">
                <Drawer
                    collapsed={collapsed}
                    onToggle={() => setCollapsed((value) => !value)}
                />
                <main className="flex-1 overflow-auto px-16 py-14">
                    <div className="w-200 max-w-full">
                        <Routes>
                            <Route
                                path="/blocklist"
                                element={<BlocklistPage />}
                            />
                            <Route path="/display" element={<DisplayPage />} />
                            <Route
                                path="/experimental"
                                element={<ExperimentalPage />}
                            />
                            <Route path="/about" element={<AboutPage />} />
                            <Route
                                path="*"
                                element={<Navigate to="/blocklist" replace />}
                            />
                        </Routes>
                    </div>
                </main>
            </div>
        </HashRouter>
    );
}

export default App;
