import { extendTrack } from './extend'
import { gcseFoundationTrack } from './gcseFoundation'

/**
 * GCSE Higher, as a track. DRAFT for the reviewer to edit (doc 35, D2).
 *
 * Higher is every Foundation skill plus 41 of its own, so this is the
 * Foundation track with Higher's skills added: a few at the end of the
 * Foundation unit they extend, the rest in six new units, each put straight
 * after the Foundation unit its skills rest on. Edit the Foundation order and
 * Higher follows.
 *
 * NOT DECIDED: where a Higher student starts. A student aiming for a 7 who
 * has not sat placement would find the next stop on Simple Arithmetic.
 * Placement ticks off what they know; for the rest, Higher may want the early
 * number units shortened or reordered. That is the reviewer's call, and it
 * would mean giving Higher its own copy of those units instead of reusing them.
 */
export const gcseHigherTrack = extendTrack(gcseFoundationTrack, {
  append: {
    // y ∝ x², y ∝ 1/x: finishes the Ratio and Proportion path for Higher.
    'rates-and-growth': ['proportion_with_powers'],
    'combined-events': ['venn_diagrams', 'conditional_probability', 'counting_without_listing'],
    transformations: ['fractional_enlargements', 'vector_proof'],
    'volume-and-surface-area': ['frustum'],
  },
  insert: [
    {
      after: 'factors-and-powers',
      unit: {
        id: 'powers-surds-bounds',
        name: 'Powers, surds and bounds',
        skills: [
          'fractional_and_negative_indices', 'surds_simplifying',
          'recurring_decimals_to_fractions', 'upper_and_lower_bounds',
        ],
      },
    },
    {
      after: 'averages',
      unit: {
        id: 'cumulative-frequency',
        name: 'Cumulative frequency and histograms',
        skills: ['cumulative_frequency', 'box_plots', 'interquartile_range', 'histograms'],
      },
    },
    {
      after: 'straight-line-graphs',
      unit: {
        id: 'functions',
        name: 'Functions and graphs',
        skills: [
          'functions_notation', 'composite_functions', 'inverse_functions',
          'perpendicular_gradients', 'gradient_of_a_curve', 'exponential_graphs', 'iteration',
        ],
      },
    },
    {
      after: 'similarity-and-trigonometry',
      unit: {
        id: 'further-trigonometry',
        name: 'Further trigonometry',
        skills: ['sine_rule', 'cosine_rule', 'area_of_triangle_sine', 'trigonometry_3d', 'trig_graphs'],
      },
    },
    {
      // After Pythagoras, similarity and trigonometry: the tangent theorems
      // and the equation of a circle rest on Pythagoras.
      after: 'similarity-and-trigonometry',
      unit: {
        id: 'circle-theorems',
        name: 'Circle theorems',
        skills: [
          'circle_theorem_angle_at_centre', 'circle_theorem_same_segment',
          'circle_theorem_cyclic_quadrilateral', 'circle_theorem_tangent',
          'circle_theorem_alternate_segment', 'equation_of_a_circle',
        ],
      },
    },
    {
      // Surds' expanding and rationalising is here, not with simplifying
      // surds, because it rests on expanding double brackets.
      after: 'quadratics',
      unit: {
        id: 'further-algebra',
        name: 'Further algebra',
        skills: [
          'completing_the_square', 'quadratic_inequalities', 'simultaneous_equations_quadratic',
          'nth_term_quadratic_sequences', 'graph_transformations', 'algebraic_fractions',
          'surds_expanding_and_rationalising', 'algebraic_proof',
        ],
      },
    },
  ],
})
