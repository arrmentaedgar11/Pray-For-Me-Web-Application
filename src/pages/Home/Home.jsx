import Card from '../../components/ui/Card/Card';
import { Sprout } from '../../icons';
import Button from "../../components/ui/Button/Button";
import './Home.css';

function Home() {
  return (
    <div className="dashboard">
      <Card title="Welcome">
        <p>
          Welcome to Pray For Me.
          We're honored to pray with you and for you.
        </p>
      </Card>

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