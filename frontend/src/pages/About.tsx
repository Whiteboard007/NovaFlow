import { Link } from 'react-router-dom'
import Header from '../components/workspace/Header'

export default function About() {
  return (
    <div className="landscape about min-h-dvh">
      <Header active="/about" />
      <main className="sheet letter">
        <img className="brand-mark float-right" src="/novaflow.png" width="78" height="78" alt="" />
        <h1>关于星流</h1>
        <p className="motto">让智能自由流动，让记忆持续生长。</p>
        <ol className="milestones">
          <li><time dateTime="2026-06-27">2026.06.27</time> 星流诞生</li>
          <li><time dateTime="2026-07-21">2026.07.21</time> 中文名定为「星流」</li>
        </ol>
        <article aria-label="晚枫的寄语">
          <p>我创造星流的初衷很简单。</p>
          <p>我想拥有一个真正属于自己的智能空间，将我所学习的技术、产生的想法、积累的知识以及尚未完成的创造，慢慢汇聚在一起。</p>
          <p>随着时间推移，我开始思考，当人工智能越来越强大，模型不断更新，我们曾经与它们经历的一切，又该如何被保留下来？</p>
          <p>我希望有一天，即使更换了模型、设备与工具，那些曾经产生的灵感、进行的探索、留下的记忆，依然能够陪伴我们继续前行。</p>
          <p>我喜欢宇宙的浩瀚，也喜欢星辰的微小。</p>
          <p>每个人都是浩瀚宇宙中独一无二的存在，每一个想法也都值得拥有属于自己的轨迹。</p>
          <p>星流是我对人工智能、自由创造以及未来生活的一次探索。</p>
          <p>愿我们始终拥有探索未知的勇气，也始终保留对这个世界的好奇。</p>
          <footer>—— 晚枫<small>始于 2026.06.27</small></footer>
        </article>
        <Link className="subtle" to="/">← 回到创作空间</Link>
      </main>
    </div>
  )
}