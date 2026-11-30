import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getStars } from "../services/starService";
import "./Stars.css";

function Stars() {
    const [stars, setStars] = useState([]);
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();

    const openStar = (starId) => {
        localStorage.setItem("scribbleSpaceActiveNote", starId);
        navigate("/workspace");
    };

    useEffect(() => {
        const fetchStars = async () => {
            try {
                const data = await getStars();
                setStars(Array.isArray(data) ? data : data.stars || []);
            } catch (error) {
                console.error("Error fetching Stars:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStars();
    }, []);

    if (loading) {
        return <h2>Loading your Stars...</h2>;
    }

    return (
        <div className="stars-page">
            <h1>Your Stars ✨</h1>
            <p>Every Star holds an idea in your universe.</p>

            {stars.length === 0 ? (
                <p>No Stars yet. Create your first Star in Workspace!</p>
            ) : (
                <div className="stars-list">
                    {stars.map((star) => (
                        <div
                            key={star._id}
                            className="star-card"
                            onClick={() => openStar(star._id)}
                        >
                            <h3>{star.title}</h3>
                            <p>
                                {star.content
                                    ? star.content.slice(0, 120)
                                    : "An empty Star..."}
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default Stars;