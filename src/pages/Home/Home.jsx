// Reusable components
import Card from '../../components/ui/Card/Card';
import Button from "../../components/ui/Button/Button";

// Custom icons
import { Sprout } from '../../icons';

// Page styles
import './Home.css';

function Home() {
  return (
    <div className="dashboard">

      {/* Welcome card */}
      <Card title="Welcome">
        <p>
          Welcome to Pray For Me.
          We're honored to pray with you and for you.
        </p>
      </Card>

      {/* Weekly Bible verse */}
      <Card
        title="Weekly Encouragement"
        className="encouragement-card"
      >
        <p>
          "Cast all your anxiety on Him because He cares for you."
        </p>

        <strong>1 Peter 5:7</strong>
      </Card>

    </div>
  );
}

export default Home;