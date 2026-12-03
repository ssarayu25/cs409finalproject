import Button from '../components/Button';

export default function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p className="page-description">This page does not exist.</p>
      <Button to="/">Return home</Button>
    </section>
  );
}
