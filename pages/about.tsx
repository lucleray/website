import source from '../public/about.md'
import { Page } from '../components/page'

export default function AboutPage() {
  return <Page path="/about" source={source} />
}
