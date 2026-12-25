// What each page says. Every claim here is something the engine does; change them together.
// watch: two sentences. tile: one question for the home screen. math: [equation, [[symbol, what it is]]]. tries: a button that sets something up.
export const WORDS = {
  orbits: {
    tile: 'Halve gravity and the Earth just gets away.',
    watch: 'A planet falls around its sun all the time and keeps missing it. Change gravity while it runs and see whether it still comes back.',
    math: [
      ['\\ddot{r}_i = G \\sum_{j} m_j \\frac{r_j - r_i}{|r_j - r_i|^3}', [['r_i', 'position of body i'], ['m_j', 'mass of body j'], ['G', 'strength of gravity, 4π² when lengths are in AU, time in years and mass in Suns']]],
      ['T = 2\\pi\\sqrt{\\frac{a^3}{G(m_1 + m_2)}}', [['T', 'one year of the planet, Kepler’s third law'], ['a', 'half the long side of the orbit'], ['m_1, m_2', 'the two masses']]],
      ['E = \\sum_{i} \\frac{1}{2} m_i v_i^2 - \\sum_{i < j} \\frac{G m_i m_j}{|r_j - r_i|}', [['E', 'energy, which should never change; the drift below is how much it did'], ['v_i', 'speed of body i']]],
    ],
    tries: [
      { name: 'Halve Gravity', say: 'From a circle, half of gravity is exactly the edge: the planet never comes back. At 0.55 it still does.', params: { system: 'pair', ecc: 0, gravity: 0.5, view: 8 } },
      { name: 'Three Suns', say: 'Three equal suns can circle each other, but the smallest nudge grows. Watch how long the pattern lasts.', params: { system: 'suns', suns: 3, planets: 2, view: 9 } },
      { name: 'Steal Speed From A Planet', say: 'The probe leaves two and a half times faster than it came. The heavy planet pays for it and barely slows.', params: { system: 'sling' } },
    ],
    simple: ['Bodies are points in a flat plane; relativity, tides and light pressure are left out.', 'A body that comes within about four times a star’s real radius merges with it. Their momentum is kept, the heat they would give off is not followed.', 'Starting speeds are the ones that fit gravity ×1, so changing gravity changes the orbit.', 'In the slingshot the sun is left out, so that only the planet can change the probe’s speed.', 'Steps are 1/2000 of a year, split finer when bodies come close.'],
  },
  pendulum: {
    tile: 'A thousandth of a degree, and soon nothing agrees.',
    watch: 'All copies start almost at the same angle and move as one, until they do not. On the chart the distance between them climbs in a rough straight line, which on this scale means it keeps doubling.',
    math: [
      ['\\ddot{\\theta}_1 = \\frac{-g(2m_1 + m_2)\\sin\\theta_1 - m_2 g \\sin(\\theta_1 - 2\\theta_2) - 2 m_2 \\sin\\Delta\\,(\\dot{\\theta}_2^2 l_2 + \\dot{\\theta}_1^2 l_1 \\cos\\Delta)}{l_1(2m_1 + m_2 - m_2\\cos 2\\Delta)}', [['θ_1, θ_2', 'angles of the two arms from straight down'], ['Δ', 'the difference θ₁ − θ₂'], ['l_1, l_2', 'lengths of the arms'], ['m_1, m_2', 'the two weights'], ['g', 'gravity']]],
      ['\\ddot{\\theta}_2 = \\frac{2\\sin\\Delta\\,(\\dot{\\theta}_1^2 l_1 M + g M \\cos\\theta_1 + \\dot{\\theta}_2^2 l_2 m_2 \\cos\\Delta)}{l_2(2m_1 + m_2 - m_2\\cos 2\\Delta)}', [['M', 'both weights together, m₁ + m₂']]],
      ['d(t) \\approx d_0 \\, e^{\\lambda t}', [['d', 'distance between two copies'], ['d_0', 'distance at the start'], ['λ', 'growth rate of a tiny gap, the Lyapunov exponent; above 0 means chaos']]],
    ],
    tries: [
      { name: 'Small Swing', say: 'The same pendulum, started low. The copies stay together: this one is not chaotic.', params: { a1: 10, a2: 14 } },
      { name: 'A Billionth Of A Degree', say: 'A million times closer at the start buys only about 12 more seconds.', params: { gap: 1e-9, copies: 20 } },
      { name: 'No Gravity', say: 'With gravity at 0 nothing pulls the arms, so from rest they stay where they are.', params: { g: 0 } },
    ],
    simple: ['The arms are stiff and weigh nothing, there is no friction and no air.', 'The growth rate is measured with a hidden near-copy that is pulled back every tenth of a second (Benettin’s method). It settles slowly.', 'Runge-Kutta steps of 1/500 second or finer. Rounding in the computer is itself a tiny nudge: in a chaotic run it grows to 10 cm within about 15 to 30 seconds. From then on you see one possible future, not the only one.'],
  },
  throw: {
    tile: 'Same arm, four worlds.',
    watch: 'Without air the path is a perfect parabola and 45° goes furthest on flat ground. Air bends the far side down and makes a lower throw the better one.',
    math: [
      ['m \\dot{v} = -m g - \\frac{1}{2} \\rho C_d A \\, |v| \\, v', [['m', 'mass of the ball'], ['v', 'its velocity'], ['g', 'gravity of the world, pointing down'], ['ρ', 'density of the air'], ['C_d', 'drag number of the shape'], ['A', 'area seen from the front']]],
      ['R = \\frac{v_0^2 \\sin 2\\alpha}{g}', [['R', 'how far it flies without air on flat ground'], ['v_0', 'speed at the start'], ['α', 'angle of the throw']]],
      ['v_t = \\sqrt{\\frac{2 m g}{\\rho C_d A}}', [['v_t', 'fastest it can fall through air']]],
    ],
    tries: [
      { name: 'Same Throw On The Moon', say: 'The usual football with a sixth of the pull and no air. The earlier throws stay for comparing.', params: { world: 'moon' }, keep: true },
      { name: 'Take The Air Away', say: 'The usual football on Earth, without air. Compare the distances: that is what the air costs a football.', params: { drag: false }, keep: true },
      { name: 'A Ball That Weighs Nothing Much', say: 'A table tennis ball on Earth reaches its fastest fall within a second or so and comes down steeply.', params: { mass: 0.0027, size: 4, speed: 30 }, keep: true },
    ],
    simple: ['The ball does not spin, and its drag number stays the same at every speed.', 'Air density and gravity are the same all the way up. Wind is left out.', 'Jupiter has no ground: this is a platform at the height where the pressure is 1 bar.', 'Mars and Jupiter use typical air densities, 0.020 and 0.16 kg/m³.', 'The best angle is found by trying: every 3 degrees, then closer and closer around the best.'],
  },
  waves: {
    tile: 'Two openings, and bands of light and nothing.',
    watch: 'Behind two openings the waves meet: crest on crest grows, crest on trough cancels. The chart compares how bright each spot on the far side is with what theory says.',
    math: [
      ['\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\nabla^2 u - \\gamma \\frac{\\partial u}{\\partial t}', [['u', 'height of the water'], ['c', 'wave speed'], ['∇^2 u', 'how much lower a spot is than its neighbours'], ['γ', 'loss']]],
      ['\\lambda = \\frac{c}{f}, \\, d \\sin\\theta = n \\lambda', [['λ', 'wavelength'], ['f', 'beats per second'], ['d', 'distance between the openings'], ['θ', 'direction of a bright band'], ['n', 'a whole number: 0 straight ahead, then 1, 2 to each side']]],
      ['\\frac{c \\, \\Delta t}{h} \\le \\frac{1}{\\sqrt{2}}', [['Δt', 'time step'], ['h', 'size of a grid cell; the step here is always chosen so that this holds, at 0.6']]],
    ],
    tries: [
      { name: 'Close One Opening', say: 'The bands go. One narrow opening sends out a single wide glow.', params: { wall: 'one' } },
      { name: 'Move Them Apart', say: 'Openings further apart give more and narrower bands.', params: { wall: 'two', apart: 60, freq: 5 } },
      { name: 'A Quiet Pond', say: 'Hard edges and no paddle. Tap anywhere; the energy left stays at 1, because nothing takes it away.', params: { source: 'none', wall: 'none', edges: 'hard' } },
    ],
    simple: ['This is the plain wave equation: all wavelengths travel at the same speed, which real water waves do not.', 'The tank is 2.4 by 1.5 m on a grid of 320 by 200, so waves shorter than about 7 cm are not allowed.', 'Soft edges swallow waves over the last 22 cm, long and short ones alike: less than 2% comes back unless a wave runs nearly along the edge. The brightness chart leaves that part out.', 'The theory line treats every point of an opening as a round source of equal strength.', 'Heights are drawn much larger than they are.'],
  },
  gas: {
    tile: 'No atom knows the temperature.',
    watch: 'Every atom starts at the same speed, and after a few hits each the speeds spread into the same curve every time. The pressure is counted from the hits on the walls and set against NkT/A.',
    math: [
      ['f(v) = \\frac{m v}{k T} \\exp(-\\frac{m v^2}{2 k T})', [['f(v)', 'share of atoms near speed v, the Maxwell-Boltzmann curve for a flat world'], ['m', 'mass of an atom, argon here'], ['k', 'Boltzmann’s constant'], ['T', 'temperature']]],
      ['p A = N k T', [['p', 'pressure; in a flat world it is force per length of wall'], ['A', 'area of the box'], ['N', 'number of atoms']]],
      ['T A = \\text{constant}', [['T A', 'stays the same when the piston moves slowly and no heat gets in; in three dimensions it would be T times V to the power 2/3']]],
    ],
    tries: [
      { name: 'Press It Slowly', say: 'The atoms bounce off a wall that comes towards them and leave faster. That is all heating by pressing is.', params: { start: 'settled', width: 24, pace: 20 } },
      { name: 'Slam It', say: 'The same distance, fifteen times faster: a front runs ahead of the piston and the gas ends hotter.', params: { start: 'settled', width: 24, pace: 300 } },
      { name: 'Let It Out', say: 'All atoms start in the left half. They fill the box and the temperature does not change, because they push nothing away.', params: { start: 'half' } },
    ],
    simple: ['A flat world with round hard discs that do not attract each other. Real argon does, a little.', 'Atoms are as heavy as argon and 0.34 nm wide unless you change it. On a small screen they are drawn slightly larger than that.', 'The third pressure line adds the room the atoms take up (Henderson’s formula) and the effect of the walls.', 'A few hundred atoms are few: the pressure is an average over up to 400 ps and still trembles.'],
  },
  net: {
    tile: 'Watch it learn a spiral, neuron by neuron.',
    watch: 'Each small square shows what one neuron makes of the whole map: the first layer draws straight edges, later ones bend them together. When the loss on unseen points rises while the other falls, the network is learning its points by heart.',
    math: [
      ['a^{(l)} = \\phi(W^{(l)} a^{(l-1)} + b^{(l)})', [['a^{(l)}', 'outputs of layer l'], ['W^{(l)}, b^{(l)}', 'weights and biases of layer l'], ['φ', 'the activation']]],
      ['L = -\\frac{1}{n} \\sum_{i} (y_i \\log p_i + (1 - y_i)\\log(1 - p_i)) + \\frac{\\lambda}{2} |W|^2', [['L', 'loss that is made smaller; the chart shows it without the last part'], ['y_i', 'kind of point i, 1 for pink and 0 for blue'], ['p_i', 'chance of pink the network gives'], ['λ', 'weight penalty']]],
      ['\\delta^{(l)} = (W^{(l+1)})^T \\delta^{(l+1)} \\odot \\phi\'(z^{(l)}), \\, \\frac{\\partial L}{\\partial W^{(l)}} = \\delta^{(l)} (a^{(l-1)})^T', [['δ^{(l)}', 'how the loss changes with the input of each neuron in layer l; it starts as p − y at the output'], ['z^{(l)}', 'input of layer l before the activation'], ['⊙', 'multiplied one by one']]],
    ],
    tries: [
      { name: 'Take The Hidden Layers Out', say: 'One straight line cannot split a checkerboard. The loss stops near 0.69, which is what guessing costs.', params: { data: 'xor', layers: 0 } },
      { name: 'Learn By Heart', say: 'Two clouds that overlap and a network far too big for them. Watch the two loss lines part.', params: { data: 'blobs', noise: 0.3, layers: 3, width: 12 } },
      { name: 'Too Large A Step', say: 'Plain SGD with a learning rate of 3 and only 4 points in a batch: the loss leaps up and down and ends no better than guessing.', params: { opt: 'sgd', lr: 3, batch: 4 } },
    ],
    simple: ['Everything here is real: the network trains in this page, with backprop written by hand. “Check The Slope” compares it with finite differences on the network you see.', 'The loss is averaged over all points, not over the last batch, and taken every 8 steps.', 'The weight penalty is added to the loss, as in classic L2, so with Adam it acts differently from AdamW.', 'Unseen points are 240 fresh ones from the same source. Your own points have none.', 'RMSProp uses a decay of 0.9, Adam 0.9 and 0.999, momentum 0.9.'],
  },
  descent: {
    tile: 'Four ways down the same hill.',
    watch: 'All four start at one place and see the same slopes, yet they take different roads. In a narrow valley SGD zigzags, momentum swings and settles, and the two that scale each direction walk almost straight.',
    math: [
      ['w \\leftarrow w - \\eta g', [['w', 'where the runner is'], ['g', 'slope there, with noise added if you set some'], ['η', 'step size. This line is SGD']]],
      ['m \\leftarrow \\beta m + g, \\, w \\leftarrow w - \\eta m', [['m', 'the move carried on. This line is Momentum'], ['β', 'share of it that is kept']]],
      ['s \\leftarrow 0.9 s + 0.1 g^2, \\, w \\leftarrow w - \\frac{\\eta g}{\\sqrt{s} + \\epsilon}', [['s', 'recent size of the slope in each direction. This line is RMSProp'], ['ε', '10⁻⁸, so that nothing is divided by 0']]],
      ['w \\leftarrow w - \\eta \\frac{\\hat{m}}{\\sqrt{\\hat{s}} + \\epsilon}', [['\\hat{m}, \\hat{s}', 'averages of the slope and its square (0.999), corrected for starting at 0. This line is Adam']]],
    ],
    tries: [
      { name: 'A Step Just Too Large', say: 'Across this valley SGD is stable only below 0.05. At 0.052 it flies off.', params: { surface: 'valley', lr: 0.052 } },
      { name: 'Out Of The Pits', say: 'Only momentum has the swing to roll through the small pits to the lowest one, from this start.', params: { surface: 'pits' } },
      { name: 'Balanced On A Saddle', say: 'The start is a hair off the ridge. See who notices first that there is a way down.', params: { surface: 'saddle' } },
    ],
    simple: ['Two numbers instead of millions. In high dimensions saddles are common and separate pits matter less.', 'Heights in the picture are on a log scale, so that the floor of a valley shows its slope too.', 'SGD and Momentum share one step size, RMSProp and Adam another, because the same number means different things to them.', 'Noise is a random error on the slope, the same for all four at each step.'],
  },
  diffusion: {
    tile: 'From pure noise back to a picture.',
    watch: 'First the data dissolves until nothing is left of it. Then new points start as pure noise, follow the arrows, and land on the same shape without ever having seen it.',
    math: [
      ['x_t = \\sqrt{\\bar{\\alpha}_t} \\, x_0 + \\sqrt{1 - \\bar{\\alpha}_t} \\, \\epsilon', [['x_0', 'a point of the data'], ['x_t', 'the same point at noise level t'], ['\\bar{α}_t', 'share of the data’s variance that is left, 1 at the start and nearly 0 at the end'], ['ε', 'random noise']]],
      ['\\nabla \\log p_t(x) = \\sum_{k} r_k(x) \\frac{\\sqrt{\\bar{\\alpha}_t} \\mu_k - x}{\\bar{\\alpha}_t s^2 + 1 - \\bar{\\alpha}_t}', [['∇ \\log p_t', 'the score: the way towards more likely places'], ['μ_k, s', 'centre and spread of cloud k'], ['r_k(x)', 'how likely x came from cloud k']]],
      ['x_{s} = \\sqrt{\\bar{\\alpha}_{s}} \\, \\hat{x}_0 + \\sqrt{1 - \\bar{\\alpha}_{s} - \\sigma^2} \\, \\hat{\\epsilon} + \\sigma z', [['x_s', 'the point one move later, at the lower noise level s'], ['\\hat{ε}, \\hat{x}_0', 'the noise guessed from the score, and the clean point it implies'], ['σ', '0 for DDIM; for DDPM the noise put back in at each move'], ['z', 'new random noise']]],
    ],
    tries: [
      { name: 'Only Eight Moves', say: 'With DDPM and so few moves about a third of the points miss the clouds.', params: { moves: 8, sampler: 'ddpm' } },
      { name: 'Eight Moves, DDIM', say: 'The same eight moves without new noise usually land closer. Compare the distance from the real data.', params: { moves: 8, sampler: 'ddim' } },
      { name: 'A Hundred Moves On A Spiral', say: 'Noise finds its way onto a thin curve.', params: { shape: 'spiral', moves: 100 } },
    ],
    simple: ['There is no network here. A real model has to learn the score from examples; here the data is a mixture of round clouds, so the score is known exactly at every noise level and used as it is.', 'What you see is therefore the error of the sampler alone, not of learning.', 'The noise schedule has 1000 levels, as in the DDPM paper; fewer moves skip levels evenly.', 'The distance from the real data is a sliced Wasserstein distance over 24 directions. Two real sets of this size are not at distance 0 either, and that number stands beside it.'],
  },
};
