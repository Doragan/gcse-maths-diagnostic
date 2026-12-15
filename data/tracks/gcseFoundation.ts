import type { TrackUnit } from './types'

/**
 * GCSE Foundation, as a track (doc 35, D2). Reviewed 2026-12-15: the order
 * below stands, Ratio and Proportion before algebra, in 21 units. The track
 * page offers one ready unit per strand beside the next stop, so this order
 * is the default, not the only way through.
 *
 * Every Foundation skill appears exactly once, and every skill comes after
 * its prerequisites (lib/track/tracks.test.ts fails otherwise). Everything
 * else here is a choice, and the notes say which.
 *
 * HOW THE ORDER WAS CHOSEN, where the graph leaves it open:
 * 1. Ratio and Proportion first (doc 35, §6), as early as the graph allows.
 *    The graph makes it wait for fractions and percentages, which it rests
 *    on, and its second half (rates) for substitution.
 * 2. Then the algebra spine: function machines, substitution, expressions,
 *    linear equations (§6).
 * 3. Then the rest, alternating topics so a student is not given seven units
 *    of shape in a row (the interleaving in doc 35, §1), with the units that
 *    carry more Foundation marks earlier where the graph allows.
 *
 * Unit sizes are 4 to 7. 118 skills in units of 5 to 8 make 15 to 23 units,
 * not the 25 doc 35 guessed; this draft has 21.
 *
 * To move a skill or a unit, move it here and run the test.
 */
export const gcseFoundationTrack: TrackUnit[] = [
  // ── Ratio and Proportion, and the number it rests on ──────────────────────
  {
    id: 'calculating',
    name: 'Calculating',
    // indices is here (squares and cubes) so growth and decay, which needs
    // it, can finish the Ratio and Proportion path in unit 6.
    skills: [
      'simple_arithmetic', 'decimals', 'rounding', 'significant_figures',
      'estimating', 'indices', 'time_calculations',
    ],
  },
  {
    id: 'fractions',
    name: 'Fractions',
    skills: [
      'fractions_of_amounts', 'simplifying_fractions', 'irregular_and_improper_fractions',
      'adding_and_subtracting_fractions', 'multiplying_fractions', 'dividing_fractions',
    ],
  },
  {
    id: 'fractions-decimals-percentages',
    name: 'Fractions, decimals and percentages',
    skills: [
      'converting_fractions_to_decimals', 'converting_decimals_to_fractions',
      'fractions_decimals_and_percentages', 'reciprocals', 'exact_calculations',
    ],
  },
  {
    id: 'ratio-and-proportion',
    name: 'Ratio, proportion and percentages',
    // proportion before ratio: the graph has ratio resting on proportion.
    skills: [
      'proportion', 'simplifying_ratio', 'ratio', 'percentage_change', 'reverse_percentage',
    ],
  },
  // ── The algebra spine starts here, because rates need substitution ────────
  {
    id: 'expressions',
    name: 'Expressions',
    skills: [
      'function_machines', 'substitution', 'simplifying_expressions',
      'forming_expressions_and_formulae', 'expanding_brackets', 'factorising',
      'equations_and_identities',
    ],
  },
  {
    id: 'rates-and-growth',
    name: 'Rates and growth',
    // The rest of Ratio and Proportion. compound_units needs substitution,
    // and direct_proportion needs compound_units, so this cannot come before
    // Expressions. converting_measurements has no such need; it is here
    // because unit conversions are what compound units turn on.
    skills: [
      'converting_measurements', 'compound_units', 'direct_proportion',
      'inverse_proportion', 'growth_and_decay',
    ],
  },
  {
    id: 'equations-and-sequences',
    name: 'Equations and sequences',
    skills: [
      'solving_linear_equations', 'sequences', 'finding_the_nth_term', 'inequalities',
      'rearranging_formulae', 'simultaneous_equations',
    ],
  },
  // ── The rest, alternating topics ─────────────────────────────────────────
  {
    id: 'angles',
    name: 'Angles and shapes',
    skills: [
      'properties_of_2d_shapes', 'angles_on_lines_and_circles',
      'alternate_and_corresponding_angles', 'angles_in_polygons', 'exterior_angles',
    ],
  },
  {
    id: 'charts',
    name: 'Collecting data and charts',
    // After Angles because pie charts need angles.
    skills: [
      'sampling', 'gathering_and_organising_data', 'simple_charts', 'pie_charts',
      'frequency_diagrams', 'time_series',
    ],
  },
  {
    id: 'factors-and-powers',
    name: 'Factors and powers',
    skills: [
      'factors_and_multiples', 'prime_factor_decomposition', 'highest_common_factor',
      'lowest_common_multiple', 'simplifying_indices', 'standard_form',
    ],
  },
  {
    id: 'perimeter-and-area',
    name: 'Perimeter and area',
    skills: [
      'lengths_and_perimeters', 'areas_of_squares_and_rectangles', 'areas_of_triangles',
      'area_of_parallelograms', 'area_of_a_trapezium',
    ],
  },
  {
    id: 'averages',
    name: 'Averages and spread',
    // grouped_frequency_tables and scatter_graphs rest on simple_charts, so
    // this comes after Collecting data and charts.
    skills: ['mode', 'median', 'mean', 'range', 'grouped_frequency_tables', 'scatter_graphs'],
  },
  {
    id: 'straight-line-graphs',
    name: 'Straight-line graphs',
    skills: [
      'coordinates', 'plotting_straight_line_graphs', 'understanding_straight_line_graphs',
      'kinematic_graphs', 'sketching_functions',
    ],
  },
  {
    id: 'probability',
    name: 'Probability',
    skills: [
      'calculating_simple_probability', 'mutually_exclusive_events', 'expected_outcomes',
      'relative_frequency', 'frequency_trees',
    ],
  },
  {
    id: 'similarity-and-trigonometry',
    name: 'Pythagoras, similarity and trigonometry',
    // Similarity first: trigonometry is "the same ratio in every similar
    // right-angled triangle" (doc 35, §6).
    skills: [
      'pythagoras_theorem', 'congruence_and_similarity', 'area_and_volume_scale_factors',
      'trigonometry_missing_sides', 'trigonometry_missing_angles', 'exact_trig_values',
    ],
  },
  {
    id: 'combined-events',
    name: 'Combined events',
    skills: ['systematic_listing', 'combined_events', 'probability_spaces', 'tree_diagrams'],
  },
  {
    id: 'circles',
    name: 'Circles and compound shapes',
    // Compound shapes are here, not in Perimeter and area, because exam
    // ones are so often a rectangle with a semicircle on it.
    skills: [
      'parts_of_a_circle', 'circumfrence_of_a_circle', 'area_of_a_circle',
      'sector_calculations', 'areas_of_compound_shapes',
    ],
  },
  {
    id: 'quadratics',
    name: 'Quadratics',
    skills: [
      'expanding_double_brackets', 'factorising_quadratics', 'difference_of_two_squares',
      'solving_quadratic_equations_factorising', 'solving_quadratic_equations_quadratic_equation',
      'quadratic_functions',
    ],
  },
  {
    id: 'transformations',
    name: 'Transformations',
    skills: ['symmetry', 'reflections', 'rotations', 'vectors', 'translations', 'enlargements'],
  },
  {
    id: 'volume-and-surface-area',
    name: '3D shapes, volume and surface area',
    skills: [
      'properties_of_3d_solids', 'volume_of_a_prism', 'volume_of_a_pyramid_and_cone',
      'volume_of_a_sphere', 'surface_area_of_a_cylinder', 'surface_area_of_a_sphere',
      'surface_area_of_a_cone',
    ],
  },
  {
    id: 'drawing-and-measuring',
    name: 'Drawing and measuring',
    skills: [
      'measuring_lines_and_angles', 'bearings', 'constructions', 'loci', 'plans_and_elevations',
    ],
  },
]
