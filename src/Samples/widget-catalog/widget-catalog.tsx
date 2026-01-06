import "./widget-catalog.scss";
import * as React from "react";
import * as SDK from "azure-devops-extension-sdk";
import * as Dashboard from "azure-devops-extension-api/Dashboard";
import { getClient } from "azure-devops-extension-api";
import {
  GitRestClient,
  GitVersionType,
  GitVersionOptions,
  GitVersionDescriptor
} from "azure-devops-extension-api/Git";
import { showRootComponent } from "../../Common";

interface IRepoWidgetSettings {
  projectId: string;
  repositoryName: string;
  filePath: string;
  branch: string;
}

interface IRepoWidgetState {
  title: string;
  htmlContent: string;
}

class HtmlViewerWidget extends React.Component<{}, IRepoWidgetState> implements Dashboard.IConfigurableWidget {
  private refreshIntervalId: NodeJS.Timeout | null = null;
  private latestSettings: IRepoWidgetSettings | null = null;
  private latestTitle: string = "";
  private fallbackProjectId = "e6ff5576-2b1a-4f1e-9b7a-19ad5ef893db";

  componentDidMount() {
    SDK.init().then(() => {
      SDK.register("sample-widget", this);

      // Auto-refresh every 5 minutes
      this.refreshIntervalId = setInterval(() => {
        if (this.latestSettings) {
          this.setStateFromSettings({ name: this.latestTitle } as any, this.latestSettings);
        }
      }, 300000); // 5 minutes
    });
  }

  componentWillUnmount(): void {
    if (this.refreshIntervalId) {
      clearInterval(this.refreshIntervalId);
    }
  }

  render(): JSX.Element {
    return (
      <div className="content">
        <h2 className="title">{this.state?.title}</h2>
        <div
          className="html-container"
          dangerouslySetInnerHTML={{
            __html: this.state?.htmlContent || "<p>Loading...</p>",
          }}
        />
      </div>
    );
  }

  async preload(_widgetSettings: Dashboard.WidgetSettings) {
    return Dashboard.WidgetStatusHelper.Success();
  }

  async load(widgetSettings: Dashboard.WidgetSettings): Promise<Dashboard.WidgetStatus> {
    if (!widgetSettings.customSettings?.data) {
      this.setState({
        title: widgetSettings.name,
        htmlContent: "<p>Please configure the widget and click Save.</p>"
      });
      return Dashboard.WidgetStatusHelper.Success();
    }

    const config = this.parseSettings(widgetSettings);
    if (!config) {
      this.setState({
        title: widgetSettings.name,
        htmlContent: "<p>Configuration is incomplete. Please save valid values.</p>"
      });
      return Dashboard.WidgetStatusHelper.Success();
    }

    this.latestSettings = config;
    this.latestTitle = widgetSettings.name;

    try {
      await this.setStateFromSettings(widgetSettings, config);
      return Dashboard.WidgetStatusHelper.Success();
    } catch (e) {
      console.error("Widget load error:", e);
      return Dashboard.WidgetStatusHelper.Failure((e as any).toString());
    }
  }

  async reload(widgetSettings: Dashboard.WidgetSettings): Promise<Dashboard.WidgetStatus> {
    return this.load(widgetSettings);
  }

  private parseSettings(widgetSettings: Dashboard.WidgetSettings): IRepoWidgetSettings | null {
    try {
      const parsed: Partial<IRepoWidgetSettings> = JSON.parse(widgetSettings.customSettings?.data || "{}");

      const projectId = parsed.projectId?.trim() || this.fallbackProjectId;
      const repositoryName = parsed.repositoryName?.trim();
      const filePath = parsed.filePath?.trim();
      const branch = parsed.branch?.trim();

      if (projectId && repositoryName && filePath && branch) {
        return {
          projectId,
          repositoryName,
          filePath,
          branch
        };
      }
    } catch (err) {
      console.warn("⚠️ Failed to parse widget settings:", err);
    }
    return null;
  }

  private async setStateFromSettings(widgetSettings: Dashboard.WidgetSettings, settings: IRepoWidgetSettings) {
    this.setState({ title: widgetSettings.name });

    try {
      const gitClient = getClient(GitRestClient);

      const versionDescriptor: GitVersionDescriptor = {
        version: settings.branch,
        versionType: GitVersionType.Branch,
        versionOptions: GitVersionOptions.None
      };

      const item = await gitClient.getItem(
        settings.repositoryName,             // repositoryId
        settings.filePath,                   // path
        settings.projectId,                  // project
        undefined,                           // scopePath
        undefined,                           // recursionLevel
        undefined,                           // includeContentMetadata
        undefined,                           // latestProcessedChange
        undefined,                           // download
        versionDescriptor,                   // versionDescriptor
        true                                 // includeContent
      );

      const htmlContent = item.content as string;
      this.setState({ htmlContent });

    } catch (err) {
      console.error("❌ Failed to load HTML content:", err);
      this.setState({
        htmlContent: "<p style='color:red;'>❌ Failed to load HTML content. Check repository, file path, branch, or permissions.</p>"
      });
    }
  }
}

showRootComponent(<HtmlViewerWidget />);
