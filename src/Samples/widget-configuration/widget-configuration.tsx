import "./widget-configuration.scss";
import * as React from "react";
import * as SDK from "azure-devops-extension-sdk";
import * as Dashboard from "azure-devops-extension-api/Dashboard";
import { TextField } from "azure-devops-ui/TextField";
import { showRootComponent } from "../../Common";

interface IRepoWidgetSettings {
  projectId: string;
  repositoryName: string;
  filePath: string;
  branch: string;
}

interface IRepoWidgetConfigState {
  projectId: string;
  repositoryName: string;
  filePath: string;
  branch: string;
}

class HtmlRepoWidgetConfig
  extends React.Component<{}, IRepoWidgetConfigState>
  implements Dashboard.IWidgetConfiguration {

  private widgetConfigurationContext?: Dashboard.IWidgetConfigurationContext;
  private settings: IRepoWidgetSettings = {} as IRepoWidgetSettings;

  private fallbackProjectId = "e6ff5576-2b1a-4f1e-9b7a-19ad5ef893db";

  constructor(props: {}) {
    super(props);
    this.state = {
      projectId: "",
      repositoryName: "",
      filePath: "",
      branch: "develop"
    };
  }

  componentDidMount() {
    SDK.init().then(async () => {
      await SDK.ready();
      SDK.register("sample-widget.config", this);
      SDK.resize(400, 350);

      // Set fallback projectId if user hasn't filled it
      if (!this.state.projectId) {
        this.setState({ projectId: this.fallbackProjectId });
        this.settings.projectId = this.fallbackProjectId;
      }
    });
  }

  render(): JSX.Element {
    return (
      <div className="content">
        <div className="config-field">
          <label className="config-field-title">Project ID</label>
          <TextField
            value={this.state.projectId}
            // Uncomment below to make the field read-only
            // readOnly
            onChange={(_e, value) => {
              this.updateSettingsAndNotify({ projectId: value });
              this.setState({ projectId: value });
            }}
          />
        </div>

        <div className="config-field">
          <label className="config-field-title">Repository Name</label>
          <TextField
            value={this.state.repositoryName}
            onChange={(_e, value) => {
              this.updateSettingsAndNotify({ repositoryName: value });
              this.setState({ repositoryName: value });
            }}
          />
        </div>

        <div className="config-field">
          <label className="config-field-title">File Path</label>
          <TextField
            value={this.state.filePath}
            onChange={(_e, value) => {
              this.updateSettingsAndNotify({ filePath: value });
              this.setState({ filePath: value });
            }}
          />
        </div>

        <div className="config-field">
          <label className="config-field-title">Branch</label>
          <TextField
            value={this.state.branch}
            onChange={(_e, value) => {
              this.updateSettingsAndNotify({ branch: value });
              this.setState({ branch: value });
            }}
          />
        </div>
      </div>
    );
  }

  private async updateSettingsAndNotify(partialSettings: Partial<IRepoWidgetSettings>) {
    this.settings = { ...this.settings, ...partialSettings };
    console.log("Settings updated:", this.settings);

    const customSettings = this.serializeWidgetSettings(this.settings);
    await this.widgetConfigurationContext?.notify(
      Dashboard.ConfigurationEvent.ConfigurationChange,
      Dashboard.ConfigurationEvent.Args(customSettings)
    );
  }

  private serializeWidgetSettings(settings: IRepoWidgetSettings): Dashboard.CustomSettings {
    return {
      data: JSON.stringify(settings),
      version: { major: 1, minor: 0, patch: 0 }
    };
  }

  private async setStateFromWidgetSettings(widgetSettings: Dashboard.WidgetSettings) {
    const deserialized: IRepoWidgetSettings | null = JSON.parse(widgetSettings.customSettings.data || "{}");
    if (deserialized) this.settings = deserialized;

    this.setState({
      projectId: deserialized?.projectId ?? this.fallbackProjectId,
      repositoryName: deserialized?.repositoryName ?? "",
      filePath: deserialized?.filePath ?? "",
      branch: deserialized?.branch ?? "develop"
    });

    if (!deserialized?.projectId) {
      this.settings.projectId = this.fallbackProjectId;
    }
  }

  async load(widgetSettings: Dashboard.WidgetSettings, context: Dashboard.IWidgetConfigurationContext): Promise<Dashboard.WidgetStatus> {
    this.widgetConfigurationContext = context;
    await this.setStateFromWidgetSettings(widgetSettings);
    return Dashboard.WidgetStatusHelper.Success();
  }

  async onSave(): Promise<Dashboard.SaveStatus> {
    if (!this.settings.projectId) {
      this.settings.projectId = this.fallbackProjectId;
    }

    const isValid =
      !!this.settings.projectId &&
      !!this.settings.repositoryName &&
      !!this.settings.filePath &&
      !!this.settings.branch;

    if (!isValid) {
      console.error("Invalid config values:", this.settings);
      return Dashboard.WidgetConfigurationSave.Invalid();
    }

    return Dashboard.WidgetConfigurationSave.Valid(this.serializeWidgetSettings(this.settings));
  }
}

showRootComponent(<HtmlRepoWidgetConfig />);
