import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import Workspace from "./pages/Workspace";
import Stars from "./pages/Stars";
import Galaxy from "./pages/Galaxy";
import Nebulae from "./pages/Nebulae";
import Spaceboard from "./pages/Spaceboard";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import "./App.css";

function App() {
    return (
        <BrowserRouter>

            <Navbar />

            <Routes>
                {/* Authentication */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                {/* Protected Pages */}
                <Route element={<ProtectedRoute />}>
                    <Route path="/" element={<Workspace />} />
                    <Route path="/workspace" element={<Workspace />} />
                    <Route path="/stars" element={<Stars />} />
                    <Route path="/constellations" element={<Galaxy />} />

                    <Route
                        path="/galaxy"
                        element={<Navigate to="/constellations" replace />}
                    />

                    <Route path="/nebulae" element={<Nebulae />} />
                    <Route path="/spaceboard" element={<Spaceboard />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>

        </BrowserRouter>
    );
}

export default App;
