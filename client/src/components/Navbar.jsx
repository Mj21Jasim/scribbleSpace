import { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";

import {
    Sparkles,
    Cloud,
    Network,
    Rocket,
    LogOut,
    Orbit,
    LogIn,
    UserPlus,
    UserRound
} from "lucide-react";

import "./Navbar.css";

function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();

    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [user, setUser] = useState(null);

    useEffect(() => {
        const token = localStorage.getItem("scribbleSpaceToken");
        const savedUser = localStorage.getItem("scribbleSpaceUser");

        setIsLoggedIn(Boolean(token));

        try {
            setUser(savedUser ? JSON.parse(savedUser) : null);
        } catch {
            setUser(null);
        }
    }, [location.pathname]);

    const handleLogout = () => {
        localStorage.removeItem("scribbleSpaceToken");
        localStorage.removeItem("scribbleSpaceUser");
        localStorage.removeItem("scribbleSpaceUserId");

        setIsLoggedIn(false);
        setUser(null);

        navigate("/login", { replace: true });
    };

    return (
        <header className="navbar">

            <NavLink to="/" className="navbar-brand">
                <Rocket size={23} />
                <span>scribbleSpace</span>
            </NavLink>

            {isLoggedIn ? (
                <>
                    <nav className="navbar-links">

                        <NavLink to="/stars" className="nav-link">
                            <Sparkles size={17} />
                            <span>Stars</span>
                        </NavLink>

                        <NavLink to="/nebulae" className="nav-link">
                            <Cloud size={17} />
                            <span>Nebulae</span>
                        </NavLink>

                        <NavLink to="/constellations" className="nav-link">
                            <Network size={17} />
                            <span>Constellation</span>
                        </NavLink>

                        <NavLink to="/spaceboard" className="nav-link">
                            <Orbit size={17} />
                            <span>Spaceboard</span>
                        </NavLink>

                    </nav>

                    <div className="navbar-profile">

                        <div className="profile-icon">
                            <UserRound size={18} />
                        </div>

                        <span className="profile-name">
                            {user?.name || "User"}
                        </span>

                        <button
                            type="button"
                            className="nav-link"
                            onClick={handleLogout}
                            title="Logout"
                        >
                            <LogOut size={17} />
                            <span>Logout</span>
                        </button>

                    </div>
                </>
            ) : (
                <nav className="navbar-links">

                    <NavLink to="/login" className="nav-link">
                        <LogIn size={17} />
                        <span>Sign In</span>
                    </NavLink>

                    <NavLink to="/register" className="nav-link">
                        <UserPlus size={17} />
                        <span>Sign Up</span>
                    </NavLink>

                </nav>
            )}

        </header>
    );
}

export default Navbar;
