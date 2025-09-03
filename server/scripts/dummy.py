# import pandas as pd
# import numpy as np
# from sklearn.ensemble import RandomForestClassifier
# from sklearn.preprocessing import LabelEncoder, StandardScaler
# from sklearn.model_selection import train_test_split
# from sklearn.tree import export_text
# import json
# import os
# import sys
# from datetime import datetime
# import re
# from itertools import combinations, product
# import warnings
# warnings.filterwarnings('ignore')
 
# def process_json_response_to_dataframe(json_response_results):
#     processed_rows = []
 
#     for employee_data in json_response_results:
#         row = {
#             'empid': employee_data.get('employee_id'),
#             'name': employee_data.get('employee_name'),
#             'age': employee_data.get('age'),
#             'location': employee_data.get('location'),
#             'department': employee_data.get('department'),
#             'gender': employee_data.get('gender'),
#             'tenure': employee_data.get('tenure'),
#             'avg_engagement_score': employee_data.get('overall_engagement_score')
#         }
#         processed_rows.append(row)
#     df = pd.DataFrame(processed_rows)
#     return df
 
# def preprocess_features(df):
#     processed_df = df.copy()

#     if 'age' in processed_df.columns:
#         processed_df['age_category'] = processed_df['age']
        
#         def extract_age_lower_bound(age_str):
#             if isinstance(age_str, str) and '-' in age_str:
#                 bounds = re.findall(r'\d+', age_str)
#                 if len(bounds) >= 2:
#                     return float(bounds[0])
#             return np.nan
        
#         processed_df['age_lower_bound'] = processed_df['age'].apply(extract_age_lower_bound)

#     if 'tenure' in processed_df.columns:
#         processed_df['tenure_category'] = processed_df['tenure']
        
#         def extract_tenure_lower_bound(tenure_str):
#             if isinstance(tenure_str, str) and '-' in tenure_str:
#                 bounds = re.findall(r'\d+', tenure_str)
#                 if len(bounds) >= 2:
#                     return float(bounds[0])
#             return np.nan
        
#         processed_df['tenure_lower_bound'] = processed_df['tenure'].apply(extract_tenure_lower_bound)

#     # Fill missing numeric values with medians
#     for col in ['age_lower_bound', 'tenure_lower_bound']:
#         if col in processed_df.columns:
#             processed_df[col] = processed_df[col].fillna(processed_df[col].median())

#     return processed_df

# def get_top_attributes_from_rf(df, feature_cols, target_column, top_n=5):
#     """
#     Identifies the most important attributes using Random Forest feature importance
#     """
#     from sklearn.ensemble import RandomForestClassifier
#     from sklearn.preprocessing import LabelEncoder

#     # Encode features if needed
#     df_encoded = df.copy()
#     for col in feature_cols:
#         if df_encoded[col].dtype == 'object':
#             df_encoded[col] = LabelEncoder().fit_transform(df_encoded[col])

#     X = df_encoded[feature_cols]
#     y = df_encoded[target_column]

#     rf = RandomForestClassifier(n_estimators=100, random_state=42)
#     rf.fit(X, y)

#     importances = rf.feature_importances_
#     feature_scores = sorted(zip(X.columns, importances), key=lambda x: -x[1])
#     return [f for f, score in feature_scores[:top_n]]

# def rank_all_attribute_combinations(df, available_attributes, target_column, top_n=5):
#     """
#     Analyzes and ranks all possible combinations of attributes from 1 to 5 elements
#     based on their predictive power for the target.
    
#     Args:
#         df (pd.DataFrame): DataFrame with employee data
#         available_attributes (list): List of attribute names
#         target_column (str): Target column to predict
#         top_n (int): Number of top combinations to return for each combination length
        
#     Returns:
#         dict: Dictionary with ranked combinations for each length (1-5)
#     """
#     from sklearn.metrics import mutual_info_score
#     from sklearn.model_selection import cross_val_score
    
#     result = {}
    
#     # Function to check if a combination exists and has sufficient variation
#     def is_valid_combination(df, attributes):

#         for attr in attributes:
#             if attr not in df.columns:
#                 print(f"Attribute '{attr}' not found in DataFrame columns", file=sys.stderr)
#                 return False
                
#         try:
#             if len(attributes) == 1:
#                 attr = attributes[0]
#                 unique_values = df[attr].nunique()
#                 return unique_values > 1
                
#             # For multiple attributes, check if their combinations exist
#             # Sample a small subset for efficiency if dataset is large
#             sample_size = min(len(df), 1000)
#             sample_df = df.sample(sample_size) if len(df) > sample_size else df
            
#             if not all(attr in sample_df.columns for attr in attributes):
#                 return False
            
#             # Check if there are at least 2 different value combinations
#             # Use a more resilient approach than groupby
#             unique_combinations = sample_df[list(attributes)].drop_duplicates()
#             return len(unique_combinations) > 1
#         except Exception as e:
#             print(f"Error checking combination validity for {attributes}: {str(e)}", file=sys.stderr)
#             return False
    
#     # Function to evaluate a combination's predictive power
#     def evaluate_combination(attributes):
#         try:
#             if not is_valid_combination(df, attributes):
#                 return attributes, -1
            
#             temp_df = df[list(attributes) + [target_column]].copy()

#             for attr in attributes:
#                 if temp_df[attr].dtype == 'object':
#                     temp_df[attr] = temp_df[attr].astype('category').cat.codes
            
#             # For single attributes, use mutual information
#             if len(attributes) == 1:
#                 attr = attributes[0]
#                 x = pd.to_numeric(temp_df[attr], errors='coerce').fillna(0)
#                 y = temp_df[target_column]
#                 mi_score = mutual_info_score(x, y)
#                 return attributes, mi_score
            
#             # For multiple attributes, train a small RandomForest and get cross-validation score
#             X = temp_df[list(attributes)]
#             y = temp_df[target_column]

#             rf = RandomForestClassifier(n_estimators=10, max_depth=3, random_state=42)
#             cv_scores = cross_val_score(rf, X, y, cv=3, scoring='roc_auc')
#             score = cv_scores.mean()
            
#             return attributes, score
#         except Exception as e:
#             print(f"Error evaluating combination {attributes}: {str(e)}", file=sys.stderr)

#             return attributes, -1
    
 
#     print("Evaluating single attributes independently:", file=sys.stderr)
#     single_attr_scores = {}
#     for attr in available_attributes:
#         try:
#             if attr in df.columns:
#                 if df[attr].nunique() > 1:  # Only if attribute has variation
#                     # For numeric features, use correlation coefficient
#                     if pd.api.types.is_numeric_dtype(df[attr]):
#                         # Correlation with target
#                         corr = df[attr].corr(df[target_column])
#                         single_attr_scores[attr] = abs(corr)
#                     else:
#                         # For categorical, use mutual info
#                         cat_encoded = pd.Categorical(df[attr]).codes
#                         mi = mutual_info_score(cat_encoded, df[target_column])
#                         single_attr_scores[attr] = mi
#         except Exception as e:
#             print(f"Error evaluating single attribute {attr}: {str(e)}", file=sys.stderr)
    
#     # Sort and store single attribute importance
#     result["1_attribute_combinations"] = []
#     for attr, score in sorted(single_attr_scores.items(), key=lambda x: x[1], reverse=True)[:top_n]:
#         # Analyze value patterns for this attribute
#         value_patterns = analyze_combination_patterns(df, (attr,), target_column)
#         result["1_attribute_combinations"].append({
#             "attributes": (attr,),
#             "predictive_score": round(score, 4),
#             "value_patterns": value_patterns[:3]  # Top 3 value patterns
#         })
    
#     # Process for each combination length (2-5)
#     for length in range(2, min(6, len(available_attributes) + 1)):
#         print(f"Evaluating {length}-attribute combinations...", file=sys.stderr)
        
#         # Generate all combinations of this length
#         all_combos = list(combinations(available_attributes, length))
        
#         # Evaluate each combination
#         combo_scores = []
#         for combo in all_combos:
#             try:
#                 # Check if all attributes exist in the dataframe
#                 if all(attr in df.columns for attr in combo):
#                     attrs, score = evaluate_combination(combo)
#                     if score > 0:  # Only include valid combinations
#                         combo_scores.append((attrs, score))
#             except Exception as e:
#                 print(f"Error processing combination {combo}: {str(e)}", file=sys.stderr)
#                 continue
        
#         # Sort by score (descending)
#         combo_scores.sort(key=lambda x: x[1], reverse=True)
        
#         # Take top N combinations
#         top_combos = combo_scores[:top_n]
        
#         # Format and store results
#         result[f"{length}_attribute_combinations"] = []
#         for combo, score in top_combos:
#             try:
#                 # For each combination, analyze specific value patterns
#                 value_patterns = analyze_combination_patterns(df, combo, target_column)
                
#                 result[f"{length}_attribute_combinations"].append({
#                     "attributes": combo,
#                     "predictive_score": round(score, 4),
#                     "value_patterns": value_patterns[:3]  # Top 3 value patterns
#                 })
#             except Exception as e:
#                 print(f"Error analyzing patterns for combination {combo}: {str(e)}", file=sys.stderr)
#                 # Add entry without patterns if analysis fails
#                 result[f"{length}_attribute_combinations"].append({
#                     "attributes": combo,
#                     "predictive_score": round(score, 4),
#                     "value_patterns": []
#                 })
    
#     return result
 
# def analyze_combination_patterns(df, attributes, target_column):
#     """
#     For a given combination of attributes, find specific value patterns
#     that are associated with the target variable.
    
#     Args:
#         df (pd.DataFrame): DataFrame with employee data
#         attributes (tuple): Attributes to analyze
#         target_column (str): Target column to predict
        
#     Returns:
#         list: List of dictionaries with value patterns and their significance
#     """
#     for attr in attributes:
#         if attr not in df.columns:
#             print(f"Warning: Attribute '{attr}' not in dataframe columns. Returning empty patterns.", file=sys.stderr)
#             return []
    
#     target_1_df = df[df[target_column] == 1]  # Low engagement
#     target_0_df = df[df[target_column] == 0]  # Not low engagement
    
#     patterns = []
    
#     try:

#         if len(attributes) == 1:
#             attr = attributes[0]
#             target_1_counts = target_1_df[attr].value_counts(normalize=True)
#             target_0_counts = target_0_df[attr].value_counts(normalize=True)
            
#             for value in target_1_counts.index:
#                 if value in target_0_counts.index:
#                     difference = target_1_counts[value] - target_0_counts[value]
#                     if difference > 0:
#                         patterns.append({
#                             "pattern": {attr: str(value)},
#                             "target_percentage": round(float(target_1_counts[value]) * 100, 2),
#                             "non_target_percentage": round(float(target_0_counts[value]) * 100, 2),
#                             "difference": round(float(difference) * 100, 2)
#                         })
        
#         else:
#             # Create a simplified approach
#             # Get unique combinations in the target group
#             target_1_combos = target_1_df[list(attributes)].drop_duplicates()

#             for _, combo in target_1_combos.iterrows():
#                 # Create filters for this combination
#                 filter_conditions = True
#                 pattern_dict = {}
                
#                 for attr in attributes:
#                     filter_conditions = filter_conditions & (df[attr] == combo[attr])
#                     pattern_dict[attr] = str(combo[attr])
                
#                 count_1 = target_1_df[filter_conditions].shape[0] / len(target_1_df) if len(target_1_df) > 0 else 0
#                 count_0 = target_0_df[filter_conditions].shape[0] / len(target_0_df) if len(target_0_df) > 0 else 0
                
#                 difference = count_1 - count_0
                
#                 if difference > 0: 
#                     patterns.append({
#                         "pattern": pattern_dict,
#                         "target_percentage": round(count_1 * 100, 2),
#                         "non_target_percentage": round(count_0 * 100, 2),
#                         "difference": round(difference * 100, 2)
#                     })
            
#     except Exception as e:
#         print(f"Error analyzing pattern for {attributes}: {str(e)}")
#         import traceback
#         traceback.print_exc()
#         return []
    
#     patterns.sort(key=lambda x: x['difference'], reverse=True)
    
#     return patterns
 
# def format_target_segments_for_output(ranked_combinations):
#     """
#     Formats the target segments in a more structured JSON format.
    
#     Args:
#         ranked_combinations (dict): The ranked combinations from extract_top_combinations_overall
        
#     Returns:
#         list: List of formatted target segments
#     """
#     formatted_segments = []
    
#     if "top_5_overall" in ranked_combinations:
#         for idx, combo_data in enumerate(ranked_combinations["top_5_overall"]):
#             # Get the top pattern if available
#             if "value_patterns" in combo_data and combo_data["value_patterns"]:
#                 pattern = combo_data["value_patterns"][0]["pattern"]
                
#                 # Create the characteristics dictionary
#                 characteristics = {}
#                 for attr, value in pattern.items():
#                     characteristics[attr] = value
                
#                 # Create the segment entry
#                 segment = {
#                     "segment_id": idx + 1,
#                     "difference_percentage": combo_data["value_patterns"][0]["difference"] if combo_data["value_patterns"] else 0,
#                     "characteristics": characteristics
#                 }
                
#                 formatted_segments.append(segment)
    
#     return formatted_segments

# def generate_low_engagement_rules(df, engagement_threshold=3.0):
#     """
#     Analyzes employee data to find patterns associated with low engagement scores.
#     Uses Random Forest to generate rules based on department, location, age, tenure, and gender.
    
#     Args:
#         output_csv (str): Path to CSV file with employee data
#         engagement_threshold (float): Threshold below which engagement is considered low
        
#     Returns:
#         dict: Dictionary with rules and statistics about low engagement patterns
#     """
#     try:
#         df = preprocess_features(df)
        
#         if 'avg_engagement_score' in df.columns:
#             df['low_engagement'] = (df['avg_engagement_score'] < engagement_threshold).astype(int)
#         else:
#             raise ValueError("CSV file does not contain engagement score column")
        
#         # Check if we have enough low engagement samples
#         low_engagement_count = df['low_engagement'].sum()
#         if low_engagement_count < 5:
#             return {
#                 "status": "insufficient_data",
#                 "message": f"Only {low_engagement_count} employees have engagement scores below {engagement_threshold}",
#                 "low_engagement_count": int(low_engagement_count),
#                 "total_employees": len(df)
#             }
        
#         key_attributes = ['department', 'location', 'gender', 'age_category', 'tenure_category']
#         # Filter to those that exist in our dataframe
#         available_attributes = [attr for attr in key_attributes if attr in df.columns]
        
#         feature_cols = []
#         label_encoders = {}
        
#         # Encode categorical features
#         categorical_features = ['department', 'location', 'gender', 'age_category', 'tenure_category']
#         for feature in categorical_features:
#             if feature in df.columns:
#                 le = LabelEncoder()
#                 df[feature + '_encoded'] = le.fit_transform(df[feature].astype(str))
#                 label_encoders[feature] = {
#                     'encoder': le,
#                     'mapping': dict(zip(le.classes_, le.transform(le.classes_)))
#                 }
#                 feature_cols.append(feature + '_encoded')
        
        
#         numeric_features = ['age_lower_bound', 'tenure_lower_bound']
#         for feature in numeric_features:
#             if feature in df.columns:
#                 # Convert to float and fill NaNs with median
#                 df[feature] = pd.to_numeric(df[feature], errors='coerce')
#                 df[feature] = df[feature].fillna(df[feature].median())
#                 feature_cols.append(feature)
        
#         print(f"Features used for modeling: {feature_cols}", file=sys.stderr)
        
#         # Create a mapping from encoded feature names to original names
#         feature_mapping = {}
#         for feature in categorical_features:
#             if feature in df.columns:
#                 feature_mapping[f"{feature}_encoded"] = feature
        
#         # Add numeric features to the mapping
#         for feature in numeric_features:
#             if feature in df.columns:
#                 if feature == 'age_lower_bound':
#                     feature_mapping[feature] = 'age'
#                 elif feature == 'tenure_lower_bound':
#                     feature_mapping[feature] = 'tenure'
#                 else:
#                     feature_mapping[feature] = feature
        

#         X = df[feature_cols]
#         y = df['low_engagement']
        
#         print("Data types for feature columns:", file=sys.stderr)
#         print(X.dtypes, file=sys.stderr)

#         if X.isna().any().any():
#             print("Warning: NaN values found in features. Filling with median values.", file=sys.stderr)
#             X = X.fillna(X.median())
        
#         # Train the Random Forest model with higher number of trees and deeper depth
#         # to ensure more combinations are explored
#         rf = RandomForestClassifier(n_estimators=100, max_depth=8,
#                                    min_samples_leaf=5, random_state=42)
#         rf.fit(X, y)
        
#         # Extract feature importances
#         feature_importance = dict(zip(feature_cols, rf.feature_importances_))
#         sorted_importance = {k: v for k, v in sorted(feature_importance.items(),
#                                                   key=lambda item: item[1],
#                                                   reverse=True)}

#         top_attributes = get_top_attributes_from_rf(
#             df, 
#             available_attributes, 
#             'low_engagement', 
#             top_n=5
#         )
        
       
#         print("Analyzing and ranking attribute combinations...", file=sys.stderr)
#         try:
#             # Get all combinations first
#             all_combinations = rank_all_attribute_combinations(
#                 df, top_attributes, 'low_engagement', top_n=10)  # Get more than we need for filtering
            
#             # Extract top combinations across all lengths
#             top_overall_combinations = extract_top_combinations_overall(all_combinations)
            
#             # Replace full results with just the top 5 overall
#             ranked_combinations = {"top_5_overall": top_overall_combinations}
            
#         except Exception as e:
#             print(f"Error in attribute combination analysis: {str(e)}", file=sys.stderr)
#             import traceback
#             traceback.print_exc(file=sys.stderr)
#             ranked_combinations = {"error": str(e)}
        
#         # Format the results
#         result = {
#             "status": "success",
#             "low_engagement_count": int(low_engagement_count),
#             "total_employees": len(df),
#             "low_engagement_percentage": round(low_engagement_count / len(df) * 100, 2),
#             "feature_importance": sorted_importance,
#             "top_rules": {rule: count for rule, count in sorted(rule_counts.items(),
#                                                             key=lambda x: x[1],
#                                                             reverse=True)[:20]},
#             "ranked_combinations": ranked_combinations,
#             "target_segments": format_target_segments_for_output(ranked_combinations)
#         }
        
#         return result
    
#     except Exception as e:
#         import traceback
#         error_details = traceback.format_exc();
        
#         return {
#             "status": "error",
#             "message": str(e),
#             "details": error_details
#         }
 
# def extract_top_combinations_overall(all_combinations, max_results=3):
#     """
#     Extract the top combinations from all attribute lengths combined,
#     ensuring they are truly distinct target segments with no redundancy.
    
#     Args:
#         all_combinations: Dictionary containing combinations by attribute count
#         max_results: Maximum number of top combinations to return
        
#     Returns:
#         list: Ranked list of the top distinct target segment combinations
#     """
#     all_combined = []
    
#     for length in range(1, 6):
#         key = f"{length}_attribute_combinations"
#         if key in all_combinations:
#             for combo in all_combinations[key]:
#                 attributes = combo.get("attributes", [])
#                 predictive_score = combo.get("predictive_score", 0)
#                 patterns = combo.get("value_patterns", [])
                
              
#                 combo_details = {
#                     "attributes": attributes,
#                     "attribute_count": length,
#                     "predictive_score": predictive_score,
#                     "value_patterns": patterns
#                 }
#                 all_combined.append(combo_details)
    
#     # First, sort all combinations by predictive score (descending)
#     sorted_combinations = sorted(all_combined, key=lambda x: x["predictive_score"], reverse=True)
    
#     # Extract pattern signatures for duplicate detection
#     for combo in sorted_combinations:
#         if combo.get("value_patterns"):
#             top_pattern = combo["value_patterns"][0]["pattern"] if combo["value_patterns"] else {}
#             combo["pattern_signature"] = frozenset(top_pattern.items())
#         else:
#             combo["pattern_signature"] = frozenset()

#     distinct_segments = []
#     used_attributes = set()
#     used_patterns = set()
    

#     for combo in sorted_combinations:
#         combo_attrs = set(combo["attributes"])
        
#         # Skip this combination if ANY of these conditions are true:
#         # 1. It's a subset/superset of an already selected combination's attributes
#         # 2. Its top pattern is the same as or contained in another selected pattern
#         skip = False
        
#         # Check attribute overlap with previously selected combinations
#         for selected in distinct_segments:
#             selected_attrs = set(selected["attributes"])
            
#             # Check for subset or superset relationship (complete containment)
#             if combo_attrs.issubset(selected_attrs) or selected_attrs.issubset(combo_attrs):
#                 skip = True
#                 break
            
#             # Check for pattern overlap (if patterns exist)
#             if combo.get("pattern_signature") and selected.get("pattern_signature"):

#                 common_pattern_keys = set(k for k, v in combo["pattern_signature"]) & \
#                                      set(k for k, v in selected["pattern_signature"])
                
#                 # If the combinations share pattern keys AND same values for those keys
#                 if common_pattern_keys:
#                     combo_pattern_dict = dict(combo["pattern_signature"])
#                     selected_pattern_dict = dict(selected["pattern_signature"])
                    
#                     # Check if values match for common keys
#                     matching_values = all(
#                         combo_pattern_dict.get(key) == selected_pattern_dict.get(key)
#                         for key in common_pattern_keys
#                     )
                    
#                     # If key patterns are identical, consider them overlapping
#                     if matching_values and len(common_pattern_keys) == min(len(combo_pattern_dict), len(selected_pattern_dict)):
#                         skip = True
#                         break
        
#         # If this combination passes all checks, add it
#         if not skip:
#             distinct_segments.append(combo)
#             used_attributes.update(combo_attrs)
#             if combo.get("pattern_signature"):
#                 used_patterns.add(combo["pattern_signature"])
            
#             # Stop once we have enough distinct segments
#             if len(distinct_segments) >= max_results:
#                 break
    
#     # Second pass: if we need more combinations, be more selective about what counts as "overlap"
#     if len(distinct_segments) < max_results:
#         print(f"Found {len(distinct_segments)} completely distinct segments. Looking for additional segments...", file=sys.stderr)
        
#         remaining_combos = [c for c in sorted_combinations if c not in distinct_segments]
        
#         # Calculate a distinctness score for each remaining combination
#         for combo in remaining_combos:
#             combo_attrs = set(combo["attributes"])
            
#             # Calculate how many new attributes this combination would add
#             new_attrs = combo_attrs.difference(used_attributes)
#             overlap_score = len(new_attrs) / len(combo_attrs) if combo_attrs else 0
            
#             # Calculate pattern distinctness
#             pattern_overlap = 0
#             if combo.get("value_patterns"):
#                 for selected in distinct_segments:
#                     if selected.get("value_patterns"):
#                         # Compare top patterns
#                         combo_pattern = combo["value_patterns"][0]["pattern"]
#                         selected_pattern = selected["value_patterns"][0]["pattern"]
                        
#                         # Count shared attributes with identical values
#                         common_keys = set(combo_pattern.keys()) & set(selected_pattern.keys())
#                         if common_keys:
#                             matching_values = sum(1 for k in common_keys if combo_pattern[k] == selected_pattern[k])
#                             pattern_overlap = max(pattern_overlap, matching_values / len(combo_pattern))
            
#             # Final distinctness score (higher is better)
#             combo["distinctness_score"] = overlap_score * (1 - pattern_overlap) * combo["predictive_score"]
        
#         # Sort by distinctness score
#         remaining_combos.sort(key=lambda x: x["distinctness_score"], reverse=True)
        
#         # Add combinations with high distinctness until we reach max_results
#         for combo in remaining_combos:
#             if combo not in distinct_segments:
#                 distinct_segments.append(combo)
#                 if len(distinct_segments) >= max_results:
#                     break
    
#     # Clean up temporary attributes we added
#     for segment in distinct_segments:
#         if "pattern_signature" in segment:
#             del segment["pattern_signature"]
#         if "distinctness_score" in segment:
#             del segment["distinctness_score"]
    
#     # Sort the final list by predictive score
#     distinct_segments.sort(key=lambda x: x["predictive_score"], reverse=True)
    
#     # Add uniqueness information to the output
#     for segment in distinct_segments:
#         segment_attrs = set(segment["attributes"])
#         other_segments_attrs = set()
#         for other in distinct_segments:
#             if other != segment:
#                 other_segments_attrs.update(other["attributes"])
        
#         unique_attrs = segment_attrs.difference(other_segments_attrs)
#         segment["uniqueness_score"] = round(len(unique_attrs) / len(segment_attrs) * 100 if segment_attrs else 0, 2)
#         segment["unique_attributes"] = list(unique_attrs)
    
#     return distinct_segments[:max_results]
 

# def extract_low_engagement_paths(tree_text, feature_names, label_encoders):
#     """
#     Extract rules from decision tree text that lead to low engagement predictions.
    
#     Args:
#         tree_text (str): Text representation of the decision tree
#         feature_names (list): List of feature column names
#         label_encoders (dict): Dictionary of label encoders for each categorical feature
        
#     Returns:
#         list: List of rules (each rule is a list of conditions)
#     """
#     lines = tree_text.split('\n')
#     paths = []
#     current_path = []
    
#     for i, line in enumerate(lines):
#         if not line.strip():
#             continue
            
#         indent = line.count('|')
        
#         # Trim the current path if we moved up in the tree
#         if indent < len(current_path):
#             current_path = current_path[:indent]
        
#         # Check if this is a leaf node predicting class 1 (low engagement)
#         if 'class: 1' in line:
#             # We found a path to low engagement, add it to our list
#             if current_path:
#                 # Convert encoded features back to their original values for better readability
#                 readable_path = []
#                 for condition in current_path:
#                     # Try to convert encoded values back to original
#                     if '<=' in condition or '>' in condition:
#                         feature, value = None, None
#                         if '<=' in condition:
#                             feature, value = condition.split('<=')
#                         elif '>' in condition:
#                             feature, value = condition.split('>')
                            
#                         feature = feature.strip()
#                         value = value.strip()
                        
#                         # If this is an encoded categorical feature, decode it
#                         if feature.endswith('_encoded'):
#                             orig_feature = feature.replace('_encoded', '')
#                             if orig_feature in label_encoders:
#                                 # Find the original value(s) that match this encoding
#                                 encoder_info = label_encoders[orig_feature]
#                                 for orig_val, encoded_val in encoder_info['mapping'].items():
#                                     if '<=' in condition and float(encoded_val) <= float(value):
#                                         readable_path.append(f"{orig_feature} is '{orig_val}'")
#                                     elif '>' in condition and float(encoded_val) > float(value):
#                                         readable_path.append(f"{orig_feature} is '{orig_val}'")
#                         else:
#                             if '<=' in condition:
#                                 readable_path.append(f"{feature} <= {value}")
#                             else:
#                                 readable_path.append(f"{feature} > {value}")
#                     else:
#                         readable_path.append(condition)
                
#                 if readable_path:
#                     paths.append(readable_path)
        
#         # Add this condition to the current path
#         elif '|--- ' in line and ':' in line and ('class:' not in line):
#             condition = line.split('|--- ')[1].strip()
#             current_path.append(condition)
    
#     return paths
 
# if __name__ == "__main__":
#     import sys
#     import json
    
#     try:
#         # Read JSON data from stdin
#         employee_data = json.load(sys.stdin)
        
#         df = process_json_response_to_dataframe(employee_data)
         
#         engagement_rules = generate_low_engagement_rules(df, engagement_threshold=3.0)
        
#         # Output results directly to stdout as JSON
#         json.dump(engagement_rules, sys.stdout)
        
#     except Exception as e:
#         # Log errors to stderr
#         print(f"Error processing data: {str(e)}", file=sys.stderr)
#         import traceback
#         traceback.print_exc(file=sys.stderr)
#         sys.exit(1)



import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.tree import export_text
import json
import os
import sys
from datetime import datetime
import re
from itertools import combinations, product
import warnings
warnings.filterwarnings('ignore')
 
def process_json_response_to_dataframe(json_response_results):
    processed_rows = []
    for employee_data in json_response_results:
        row = {
            'empid': employee_data.get('employee_id'),
            'name': employee_data.get('employee_name'),
            'age': employee_data.get('age'),
            'location': employee_data.get('location'),
            'department': employee_data.get('department'),
            'gender': employee_data.get('gender'),
            'tenure': employee_data.get('tenure'),
            'avg_engagement_score': employee_data.get('overall_engagement_score')
        }
        processed_rows.append(row)
    df = pd.DataFrame(processed_rows)
    return df
 
def preprocess_features(df):
    processed_df = df.copy()
    if 'age' in processed_df.columns:
        processed_df['age_category'] = processed_df['age'].astype(str)
        def is_numeric_age(age_val):
            try:
                float(age_val)
                return True
            except (ValueError, TypeError):
                return False
        def extract_age_lower_bound(age_str):
            try:
                return float(age_str)
            except (ValueError, TypeError):
                if isinstance(age_str, str) and '-' in age_str:
                    try:
                        bounds = re.findall(r'\d+', age_str)
                        if len(bounds) >= 2:
                            return float(bounds[0])
                    except:
                        pass
                return np.nan
        processed_df['age_lower_bound'] = processed_df['age'].astype(str).apply(extract_age_lower_bound)
    if 'tenure' in processed_df.columns:
        if processed_df['tenure'].dtype == 'object':
            processed_df['tenure_category'] = processed_df['tenure']
            def extract_tenure_lower_bound(tenure_str):
                try:
                    return float(tenure_str)
                except (ValueError, TypeError):
                    if isinstance(tenure_str, str) and '-' in tenure_str:
                        try:
                            bounds = re.findall(r'\d+', tenure_str)
                            if len(bounds) >= 2:
                                return float(bounds[0])
                        except:
                            pass
                    return np.nan
            processed_df['tenure_lower_bound'] = processed_df['tenure'].astype(str).apply(extract_tenure_lower_bound)
    numeric_cols = ['age_lower_bound', 'tenure_lower_bound']
    for col in numeric_cols:
        if col in processed_df.columns:
            processed_df[col] = processed_df[col].fillna(processed_df[col].median())
    return processed_df

def get_top_attributes_from_rf(df, feature_cols, target_column, top_n=5):
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.preprocessing import LabelEncoder
    df_encoded = df.copy()
    for col in feature_cols:
        if df_encoded[col].dtype == 'object':
            df_encoded[col] = LabelEncoder().fit_transform(df_encoded[col])
    X = df_encoded[feature_cols]
    y = df_encoded[target_column]
    rf = RandomForestClassifier(n_estimators=100, random_state=42)
    rf.fit(X, y)
    importances = rf.feature_importances_
    feature_scores = sorted(zip(X.columns, importances), key=lambda x: -x[1])
    return [f for f, score in feature_scores[:top_n]]

def rank_all_attribute_combinations(df, available_attributes, target_column, top_n=5):
    from sklearn.metrics import mutual_info_score
    from sklearn.model_selection import cross_val_score
    result = {}
    def is_valid_combination(df, attributes):
        for attr in attributes:
            if attr not in df.columns:
                print(f"Attribute '{attr}' not found in DataFrame columns", file=sys.stderr)
                return False
        try:
            if len(attributes) == 1:
                attr = attributes[0]
                unique_values = df[attr].nunique()
                return unique_values > 1
            sample_size = min(len(df), 1000)
            sample_df = df.sample(sample_size) if len(df) > sample_size else df
            if not all(attr in sample_df.columns for attr in attributes):
                return False
            unique_combinations = sample_df[list(attributes)].drop_duplicates()
            return len(unique_combinations) > 1
        except Exception as e:
            print(f"Error checking combination validity for {attributes}: {str(e)}", file=sys.stderr)
            return False
    def evaluate_combination(attributes):
        try:
            if not is_valid_combination(df, attributes):
                return attributes, -1
            temp_df = df[list(attributes) + [target_column]].copy()
            for attr in attributes:
                if temp_df[attr].dtype == 'object':
                    temp_df[attr] = temp_df[attr].astype('category').cat.codes
            if len(attributes) == 1:
                attr = attributes[0]
                x = pd.to_numeric(temp_df[attr], errors='coerce').fillna(0)
                y = temp_df[target_column]
                mi_score = mutual_info_score(x, y)
                return attributes, mi_score
            X = temp_df[list(attributes)]
            y = temp_df[target_column]
            rf = RandomForestClassifier(n_estimators=10, max_depth=3, random_state=42)
            cv_scores = cross_val_score(rf, X, y, cv=3, scoring='roc_auc')
            score = cv_scores.mean()
            return attributes, score
        except Exception as e:
            print(f"Error evaluating combination {attributes}: {str(e)}", file=sys.stderr)
            return attributes, -1
    print("Evaluating single attributes independently:", file=sys.stderr)
    single_attr_scores = {}
    for attr in available_attributes:
        try:
            if attr in df.columns:
                if df[attr].nunique() > 1:
                    if pd.api.types.is_numeric_dtype(df[attr]):
                        corr = df[attr].corr(df[target_column])
                        single_attr_scores[attr] = abs(corr)
                    else:
                        cat_encoded = pd.Categorical(df[attr]).codes
                        mi = mutual_info_score(cat_encoded, df[target_column])
                        single_attr_scores[attr] = mi
        except Exception as e:
            print(f"Error evaluating single attribute {attr}: {str(e)}", file=sys.stderr)
    result["1_attribute_combinations"] = []
    for attr, score in sorted(single_attr_scores.items(), key=lambda x: x[1], reverse=True)[:top_n]:
        value_patterns = analyze_combination_patterns(df, (attr,), target_column)
        result["1_attribute_combinations"].append({
            "attributes": (attr,),
            "predictive_score": round(score, 4),
            "value_patterns": value_patterns[:3]
        })
    for length in range(2, min(6, len(available_attributes) + 1)):
        print(f"Evaluating {length}-attribute combinations...", file=sys.stderr)
        all_combos = list(combinations(available_attributes, length))
        combo_scores = []
        for combo in all_combos:
            try:
                if all(attr in df.columns for attr in combo):
                    attrs, score = evaluate_combination(combo)
                    if score > 0:
                        combo_scores.append((attrs, score))
            except Exception as e:
                print(f"Error processing combination {combo}: {str(e)}", file=sys.stderr)
                continue
        combo_scores.sort(key=lambda x: x[1], reverse=True)
        top_combos = combo_scores[:top_n]
        result[f"{length}_attribute_combinations"] = []
        for combo, score in top_combos:
            try:
                value_patterns = analyze_combination_patterns(df, combo, target_column)
                result[f"{length}_attribute_combinations"].append({
                    "attributes": combo,
                    "predictive_score": round(score, 4),
                    "value_patterns": value_patterns[:3]
                })
            except Exception as e:
                print(f"Error analyzing patterns for combination {combo}: {str(e)}", file=sys.stderr)
                result[f"{length}_attribute_combinations"].append({
                    "attributes": combo,
                    "predictive_score": round(score, 4),
                    "value_patterns": []
                })
    return result
 
def analyze_combination_patterns(df, attributes, target_column):
    for attr in attributes:
        if attr not in df.columns:
            print(f"Warning: Attribute '{attr}' not in dataframe columns. Returning empty patterns.", file=sys.stderr)
            return []
    target_1_df = df[df[target_column] == 1]
    target_0_df = df[df[target_column] == 0]
    patterns = []
    try:
        if len(attributes) == 1:
            attr = attributes[0]
            target_1_counts = target_1_df[attr].value_counts(normalize=True)
            target_0_counts = target_0_df[attr].value_counts(normalize=True)
            for value in target_1_counts.index:
                if value in target_0_counts.index:
                    difference = target_1_counts[value] - target_0_counts[value]
                    if difference > 0:
                        patterns.append({
                            "pattern": {attr: str(value)},
                            "target_percentage": round(float(target_1_counts[value]) * 100, 2),
                            "non_target_percentage": round(float(target_0_counts[value]) * 100, 2),
                            "difference": round(float(difference) * 100, 2)
                        })
        else:
            target_1_combos = target_1_df[list(attributes)].drop_duplicates()
            for _, combo in target_1_combos.iterrows():
                filter_conditions = True
                pattern_dict = {}
                for attr in attributes:
                    filter_conditions = filter_conditions & (df[attr] == combo[attr])
                    pattern_dict[attr] = str(combo[attr])
                count_1 = target_1_df[filter_conditions].shape[0] / len(target_1_df) if len(target_1_df) > 0 else 0
                count_0 = target_0_df[filter_conditions].shape[0] / len(target_0_df) if len(target_0_df) > 0 else 0
                difference = count_1 - count_0
                if difference > 0:
                    patterns.append({
                        "pattern": pattern_dict,
                        "target_percentage": round(count_1 * 100, 2),
                        "non_target_percentage": round(count_0 * 100, 2),
                        "difference": round(difference * 100, 2)
                    })
    except Exception as e:
        print(f"Error analyzing pattern for {attributes}: {str(e)}")
        import traceback
        traceback.print_exc()
        return []
    patterns.sort(key=lambda x: x['difference'], reverse=True)
    return patterns
 
def format_target_segments_for_output(ranked_combinations):
    formatted_segments = []
    if "top_5_overall" in ranked_combinations:
        for idx, combo_data in enumerate(ranked_combinations["top_5_overall"]):
            if "value_patterns" in combo_data and combo_data["value_patterns"]:
                pattern = combo_data["value_patterns"][0]["pattern"]
                characteristics = {}
                for attr, value in pattern.items():
                    characteristics[attr] = value
                segment = {
                    "segment_id": idx + 1,
                    "difference_percentage": combo_data["value_patterns"][0]["difference"] if combo_data["value_patterns"] else 0,
                    "characteristics": characteristics
                }
                formatted_segments.append(segment)
    return formatted_segments

def generate_low_engagement_rules(df, engagement_threshold=3.0):
    try:
        df = preprocess_features(df)
        if 'avg_engagement_score' in df.columns:
            df['low_engagement'] = (df['avg_engagement_score'] < engagement_threshold).astype(int)
        else:
            raise ValueError("CSV file does not contain engagement score column")
        low_engagement_count = df['low_engagement'].sum()
        if low_engagement_count < 5:
            return {
                "status": "insufficient_data",
                "message": f"Only {low_engagement_count} employees have engagement scores below {engagement_threshold}",
                "low_engagement_count": int(low_engagement_count),
                "total_employees": len(df)
            }
        key_attributes = ['department', 'location', 'gender', 'age_category', 'tenure_category']
        available_attributes = [attr for attr in key_attributes if attr in df.columns]
        print(f"Analyzing all combinations of: {', '.join(available_attributes)}", file=sys.stderr)
        feature_cols = []
        label_encoders = {}
        categorical_features = ['department', 'location', 'gender', 'age_category', 'tenure_category']
        for feature in categorical_features:
            if feature in df.columns:
                le = LabelEncoder()
                df[feature + '_encoded'] = le.fit_transform(df[feature].astype(str))
                label_encoders[feature] = {
                    'encoder': le,
                    'mapping': dict(zip(le.classes_, le.transform(le.classes_)))
                }
                feature_cols.append(feature + '_encoded')
        numeric_features = ['age_lower_bound', 'tenure_lower_bound']
        for feature in numeric_features:
            if feature in df.columns:
                df[feature] = pd.to_numeric(df[feature], errors='coerce')
                df[feature] = df[feature].fillna(df[feature].median())
                feature_cols.append(feature)
        print(f"Features used for modeling: {feature_cols}", file=sys.stderr)
        feature_mapping = {}
        for feature in categorical_features:
            if feature in df.columns:
                feature_mapping[f"{feature}_encoded"] = feature
        for feature in numeric_features:
            if feature in df.columns:
                if feature == 'age_lower_bound':
                    feature_mapping[feature] = 'age'
                elif feature == 'tenure_lower_bound':
                    feature_mapping[feature] = 'tenure'
                else:
                    feature_mapping[feature] = feature
        X = df[feature_cols]
        y = df['low_engagement']
        print("Data types for feature columns:", file=sys.stderr)
        print(X.dtypes, file=sys.stderr)
        if X.isna().any().any():
            print("Warning: NaN values found in features. Filling with median values.", file=sys.stderr)
            X = X.fillna(X.median())
        rf = RandomForestClassifier(n_estimators=100, max_depth=8,
                                   min_samples_leaf=5, random_state=42)
        rf.fit(X, y)
        feature_importance = dict(zip(feature_cols, rf.feature_importances_))
        sorted_importance = {k: v for k, v in sorted(feature_importance.items(),
                                                  key=lambda item: item[1],
                                                  reverse=True)}
        rules = []
        for i, tree in enumerate(rf.estimators_):
            tree_text = export_text(tree, feature_names=feature_cols)
            paths = extract_low_engagement_paths(tree_text, feature_cols, label_encoders)
            rules.extend(paths)
        rule_counts = {}
        for rule in rules:
            rule_str = ' AND '.join(rule)
            if rule_str in rule_counts:
                rule_counts[rule_str] += 1
            else:
                rule_counts[rule_str] = 1
        top_attributes = get_top_attributes_from_rf(
            df, 
            available_attributes, 
            'low_engagement', 
            top_n=5
        )
        print("Analyzing and ranking attribute combinations...", file=sys.stderr)
        try:
            all_combinations = rank_all_attribute_combinations(
                df, top_attributes, 'low_engagement', top_n=10)
            top_overall_combinations = extract_top_combinations_overall(all_combinations)
            ranked_combinations = {"top_5_overall": top_overall_combinations}
        except Exception as e:
            print(f"Error in attribute combination analysis: {str(e)}", file=sys.stderr)
            import traceback
            traceback.print_exc(file=sys.stderr)
            ranked_combinations = {"error": str(e)}
        result = {
            "status": "success",
            "low_engagement_count": int(low_engagement_count),
            "total_employees": len(df),
            "low_engagement_percentage": round(low_engagement_count / len(df) * 100, 2),
            "feature_importance": sorted_importance,
            "top_rules": {rule: count for rule, count in sorted(rule_counts.items(),
                                                            key=lambda x: x[1],
                                                            reverse=True)[:20]},
            "ranked_combinations": ranked_combinations,
            "target_segments": format_target_segments_for_output(ranked_combinations)
        }
        return result
    except Exception as e:
        import traceback
        error_details = traceback.format_exc();
        return {
            "status": "error",
            "message": str(e),
            "details": error_details
        }
 
def extract_top_combinations_overall(all_combinations, max_results=3):
    all_combined = []
    for length in range(1, 6):
        key = f"{length}_attribute_combinations"
        if key in all_combinations:
            for combo in all_combinations[key]:
                attributes = combo.get("attributes", [])
                predictive_score = combo.get("predictive_score", 0)
                patterns = combo.get("value_patterns", [])
                combo_details = {
                    "attributes": attributes,
                    "attribute_count": length,
                    "predictive_score": predictive_score,
                    "value_patterns": patterns
                }
                all_combined.append(combo_details)
    sorted_combinations = sorted(all_combined, key=lambda x: x["predictive_score"], reverse=True)
    for combo in sorted_combinations:
        if combo.get("value_patterns"):
            top_pattern = combo["value_patterns"][0]["pattern"] if combo["value_patterns"] else {}
            combo["pattern_signature"] = frozenset(top_pattern.items())
        else:
            combo["pattern_signature"] = frozenset()
    distinct_segments = []
    used_attributes = set()
    used_patterns = set()
    for combo in sorted_combinations:
        combo_attrs = set(combo["attributes"])
        skip = False
        for selected in distinct_segments:
            selected_attrs = set(selected["attributes"])
            if combo_attrs.issubset(selected_attrs) or selected_attrs.issubset(combo_attrs):
                skip = True
                break
            if combo.get("pattern_signature") and selected.get("pattern_signature"):
                common_pattern_keys = set(k for k, v in combo["pattern_signature"]) & \
                                     set(k for k, v in selected["pattern_signature"])
                if common_pattern_keys:
                    combo_pattern_dict = dict(combo["pattern_signature"])
                    selected_pattern_dict = dict(selected["pattern_signature"])
                    matching_values = all(
                        combo_pattern_dict.get(key) == selected_pattern_dict.get(key)
                        for key in common_pattern_keys
                    )
                    if matching_values and len(common_pattern_keys) == min(len(combo_pattern_dict), len(selected_pattern_dict)):
                        skip = True
                        break
        if not skip:
            distinct_segments.append(combo)
            used_attributes.update(combo_attrs)
            if combo.get("pattern_signature"):
                used_patterns.add(combo["pattern_signature"])
            if len(distinct_segments) >= max_results:
                break
    if len(distinct_segments) < max_results:
        print(f"Found {len(distinct_segments)} completely distinct segments. Looking for additional segments...", file=sys.stderr)
        remaining_combos = [c for c in sorted_combinations if c not in distinct_segments]
        for combo in remaining_combos:
            combo_attrs = set(combo["attributes"])
            new_attrs = combo_attrs.difference(used_attributes)
            overlap_score = len(new_attrs) / len(combo_attrs) if combo_attrs else 0
            pattern_overlap = 0
            if combo.get("value_patterns"):
                for selected in distinct_segments:
                    if selected.get("value_patterns"):
                        combo_pattern = combo["value_patterns"][0]["pattern"]
                        selected_pattern = selected["value_patterns"][0]["pattern"]
                        common_keys = set(combo_pattern.keys()) & set(selected_pattern.keys())
                        if common_keys:
                            matching_values = sum(1 for k in common_keys if combo_pattern[k] == selected_pattern[k])
                            pattern_overlap = max(pattern_overlap, matching_values / len(combo_pattern))
            combo["distinctness_score"] = overlap_score * (1 - pattern_overlap) * combo["predictive_score"]
        remaining_combos.sort(key=lambda x: x["distinctness_score"], reverse=True)
        for combo in remaining_combos:
            if combo not in distinct_segments:
                distinct_segments.append(combo)
                if len(distinct_segments) >= max_results:
                    break
    for segment in distinct_segments:
        if "pattern_signature" in segment:
            del segment["pattern_signature"]
        if "distinctness_score" in segment:
            del segment["distinctness_score"]
    distinct_segments.sort(key=lambda x: x["predictive_score"], reverse=True)
    for segment in distinct_segments:
        segment_attrs = set(segment["attributes"])
        other_segments_attrs = set()
        for other in distinct_segments:
            if other != segment:
                other_segments_attrs.update(other["attributes"])
        unique_attrs = segment_attrs.difference(other_segments_attrs)
        segment["uniqueness_score"] = round(len(unique_attrs) / len(segment_attrs) * 100 if segment_attrs else 0, 2)
        segment["unique_attributes"] = list(unique_attrs)
    return distinct_segments[:max_results]
 
def extract_low_engagement_paths(tree_text, feature_names, label_encoders):
    lines = tree_text.split('\n')
    paths = []
    current_path = []
    for i, line in enumerate(lines):
        if not line.strip():
            continue
        indent = line.count('|')
        if indent < len(current_path):
            current_path = current_path[:indent]
        if 'class: 1' in line:
            if current_path:
                readable_path = []
                for condition in current_path:
                    if '<=' in condition or '>' in condition:
                        feature, value = None, None
                        if '<=' in condition:
                            feature, value = condition.split('<=')
                        elif '>' in condition:
                            feature, value = condition.split('>')
                        feature = feature.strip()
                        value = value.strip()
                        if feature.endswith('_encoded'):
                            orig_feature = feature.replace('_encoded', '')
                            if orig_feature in label_encoders:
                                encoder_info = label_encoders[orig_feature]
                                for orig_val, encoded_val in encoder_info['mapping'].items():
                                    if '<=' in condition and float(encoded_val) <= float(value):
                                        readable_path.append(f"{orig_feature} is '{orig_val}'")
                                    elif '>' in condition and float(encoded_val) > float(value):
                                        readable_path.append(f"{orig_feature} is '{orig_val}'")
                        else:
                            if '<=' in condition:
                                readable_path.append(f"{feature} <= {value}")
                            else:
                                readable_path.append(f"{feature} > {value}")
                    else:
                        readable_path.append(condition)
                if readable_path:
                    paths.append(readable_path)
        elif '|--- ' in line and ':' in line and ('class:' not in line):
            condition = line.split('|--- ')[1].strip()
            current_path.append(condition)
    return paths
 
if __name__ == "__main__":
    import sys
    import json
    try:
        employee_data = json.load(sys.stdin)
        df = process_json_response_to_dataframe(employee_data)
        engagement_rules = generate_low_engagement_rules(df, engagement_threshold=3.0)
        json.dump(engagement_rules, sys.stdout)
    except Exception as e:
        print(f"Error processing data: {str(e)}", file=sys.stderr)
        import traceback
        traceback.print_exc(file=sys.stderr)
        sys.exit(1)