import { RenderTag } from '@/components/ui';

// SSG
export default function Guidelines() {
  return (
    <div className="stack">
      <h1>Review guidelines</h1>
      <ul className="stack muted"><li>Only completed pickups can be reviewed, so every review is verified.</li><li>Describe the food and the waiting time, not the people.</li><li>Rate each dish separately; restaurants use it to improve their menu.</li><li>Abusive reviews are removed by the admin.</li></ul>
      <RenderTag mode="SSG" why="fixed policy text, built once" />
    </div>
  );
}
