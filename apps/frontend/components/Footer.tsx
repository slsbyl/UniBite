import Link from 'next/link';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-in">
        <div style={{ maxWidth: 320 }}>
          <Link href="/" className="brand" aria-label="UniBite home"><Logo tone="dark" id="foot-logo" /></Link>
          <p className="small" style={{ marginTop: '.6rem' }}>Order during the lecture, pick up at the break. Made for campus life: pickup only, no delivery, no queue.</p>
        </div>
        <div><h4>Eat</h4><Link href="/restaurants">Restaurants</Link><Link href="/top-rated">Top rated</Link><Link href="/popular-meals">Popular meals</Link><Link href="/offers">Offers</Link></div>
        <div><h4>Plan</h4><Link href="/rush-hours">Rush hours</Link><Link href="/tips/break-planner">Break planner</Link><Link href="/campus-map">Campus map</Link></div>
        <div><h4>Help</h4><Link href="/help/how-to-order">How to order</Link><Link href="/rewards-program">Rewards program</Link><Link href="/feedback-guidelines">Review guidelines</Link></div>
      </div>
    </footer>
  );
}
