#!/bin/bash

# Access the deployment ID from the environment variable
DEPLOYMENT_ID=$CODEDEPLOY_DEPLOYMENT_ID

# Access the deployment group name from the environment variable
DEPLOYMENT_GROUP_NAME=$CODEDEPLOY_DEPLOYMENT_GROUP

# Log the deployment ID and group name (optional)
echo "Deployment ID: $DEPLOYMENT_ID"
echo "Deployment Group Name: $DEPLOYMENT_GROUP_NAME"

# Define the deployment root path
DEPLOYMENT_ROOT="/opt/codedeploy-agent/deployment-root"

# Construct the path to the deployment archive
DEPLOYMENT_ARCHIVE_PATH="$DEPLOYMENT_ROOT/$DEPLOYMENT_GROUP_NAME/$DEPLOYMENT_ID/deployment-archive"

# Log the deployment archive path (optional)
echo "Deployment Archive Path: $DEPLOYMENT_ARCHIVE_PATH"

# Define the destination directory where you want to clean up
DESTINATION_DIR="/path/to/destination"

# Use rsync to synchronize files and delete extraneous files in the destination
# This will delete files in the destination that are not present in the deployment archive
rsync -av --delete "$DEPLOYMENT_ARCHIVE_PATH/" "$DESTINATION_DIR/"

# Log completion
echo "Cleanup completed. Files in $DESTINATION_DIR have been synchronized with $DEPLOYMENT_ARCHIVE_PATH."

