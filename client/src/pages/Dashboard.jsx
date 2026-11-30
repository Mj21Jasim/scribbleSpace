import { Link } from "react-router-dom";

import {
    Sparkles,
    Orbit,
    Cloud,
    Network,
    Plus,
    ArrowUpRight,
    Lightbulb,
    Clock,
    Stars
} from "lucide-react";

import "./Dashboard.css";

function Dashboard() {

    const stats = [
        {
            title: "Total Stars",
            value: "24",
            icon: <Sparkles />,
            color: "purple"
        },
        {
            title: "Galaxies",
            value: "04",
            icon: <Orbit />,
            color: "blue"
        },
        {
            title: "Nebulae",
            value: "08",
            icon: <Cloud />,
            color: "pink"
        },
        {
            title: "Connections",
            value: "36",
            icon: <Network />,
            color: "gold"
        }
    ];

    const spaces = [
        {
            title: "Stars",
            description: "Capture your thoughts, ideas and inspiration.",
            icon: <Sparkles />,
            link: "/stars",
            color: "purple"
        },
        {
            title: "Galaxy",
            description: "Explore your ideas through a visual universe.",
            icon: <Orbit />,
            link: "/galaxy",
            color: "blue"
        },
        {
            title: "Nebulae",
            description: "Group your thoughts into meaningful collections.",
            icon: <Cloud />,
            link: "/nebulae",
            color: "pink"
        },
        {
            title: "Constellations",
            description: "Connect related ideas and discover relationships.",
            icon: <Network />,
            link: "/constellations",
            color: "gold"
        }
    ];

    const recentIdeas = [
        {
            title: "My Creative Universe",
            category: "Personal Ideas",
            date: "Today",
            icon: "✦"
        },
        {
            title: "Project Planning",
            category: "Work",
            date: "Yesterday",
            icon: "🚀"
        },
        {
            title: "Future Dreams",
            category: "Inspiration",
            date: "2 days ago",
            icon: "🌙"
        }
    ];

    return (

        <div className="dashboard">

            {/* Welcome Section */}

            <section className="welcome-section">

                <div className="welcome-content">

                    <span className="welcome-label">
                        <Stars size={15} />
                        YOUR PERSONAL UNIVERSE
                    </span>

                    <h1>
                        Welcome to your
                        <span> universe.</span>
                    </h1>

                    <p>
                        Every great idea begins with a spark.
                        Explore your thoughts, connect your ideas
                        and create something extraordinary.
                    </p>

                    <Link to="/stars" className="create-button">
                        <Plus size={19} />
                        Create a new star
                    </Link>

                </div>

                <div className="welcome-visual">

                    <div className="orbit orbit-one">
                        <div className="orbit-dot"></div>
                    </div>

                    <div className="orbit orbit-two">
                        <div className="orbit-dot"></div>
                    </div>

                    <div className="universe-core">
                        <Sparkles size={42} />
                    </div>

                    <div className="floating-star star-one">✦</div>
                    <div className="floating-star star-two">✧</div>
                    <div className="floating-star star-three">✦</div>

                </div>

            </section>


            {/* Statistics */}

            <section className="stats-section">

                <div className="section-heading">
                    <div>
                        <h2>Your Universe at a Glance</h2>
                        <p>A little overview of your creative world.</p>
                    </div>
                </div>

                <div className="stats-grid">

                    {stats.map((stat, index) => (

                        <div className="stat-card" key={index}>

                            <div className={`stat-icon ${stat.color}`}>
                                {stat.icon}
                            </div>

                            <div>
                                <h3>{stat.value}</h3>
                                <p>{stat.title}</p>
                            </div>

                        </div>

                    ))}

                </div>

            </section>


            {/* Explore Section */}

            <section className="explore-section">

                <div className="section-heading">

                    <div>
                        <h2>Explore Your Universe</h2>
                        <p>Choose where your imagination takes you.</p>
                    </div>

                </div>

                <div className="spaces-grid">

                    {spaces.map((space, index) => (

                        <Link
                            to={space.link}
                            className="space-card"
                            key={index}
                        >

                            <div className={`space-icon ${space.color}`}>
                                {space.icon}
                            </div>

                            <ArrowUpRight
                                className="space-arrow"
                                size={19}
                            />

                            <h3>{space.title}</h3>

                            <p>{space.description}</p>

                        </Link>

                    ))}

                </div>

            </section>


            {/* Recent Ideas */}

            <section className="recent-section">

                <div className="section-heading">

                    <div>
                        <h2>Recently Explored</h2>
                        <p>Your latest creative discoveries.</p>
                    </div>

                    <Link to="/stars" className="view-all">
                        View all <ArrowUpRight size={16} />
                    </Link>

                </div>

                <div className="recent-list">

                    {recentIdeas.map((idea, index) => (

                        <div className="recent-item" key={index}>

                            <div className="recent-icon">
                                {idea.icon}
                            </div>

                            <div className="recent-info">
                                <h3>{idea.title}</h3>
                                <p>{idea.category}</p>
                            </div>

                            <span className="recent-date">
                                <Clock size={14} />
                                {idea.date}
                            </span>

                        </div>

                    ))}

                </div>

            </section>


            {/* Bottom Quote */}

            <div className="dashboard-quote">

                <Lightbulb size={20} />

                <p>
                    "Your imagination is the only limit
                    to how far your universe can expand."
                </p>

            </div>

        </div>
    );
}

export default Dashboard;
